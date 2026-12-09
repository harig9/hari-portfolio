import {
  APPROVED_PROJECTS,
  type ApprovedProjectId,
  type BaselineProjectConfig,
  type ProjectAvailabilityStatus,
  type ProjectFeatureItem,
  type ProjectReleaseNote,
  type ProjectScreenshot,
} from './data/projectsRegistry.ts';

interface LiveSyncedMetadata {
  name?: string;
  subtitle?: string;
  category?: string;
  description?: string;
  projectGoal?: string;
  features?: ProjectFeatureItem[];
  techStack?: string[];
  version?: string;
  lastUpdated?: string;
  releaseNotes?: ProjectReleaseNote[];
  screenshots?: ProjectScreenshot[];
  deploymentUrl?: string;
  reportedStatus?: string;
}

interface ServerSyncItem {
  projectId: ApprovedProjectId;
  deploymentUrl: string;
  availability: ProjectAvailabilityStatus;
  httpStatus: number | null;
  checkedAt: string;
  metadataSource: 'live_metadata' | 'deployment_only';
  metadataEndpoint: string | null;
  deploymentLastModified: string | null;
  metadata: LiveSyncedMetadata | null;
  error?: string;
}

interface CachedProjectRecord {
  metadata: LiveSyncedMetadata | null;
  metadataSource: 'live_metadata' | 'deployment_only';
  metadataEndpoint: string | null;
  deploymentLastModified: string | null;
  lastSyncedAt: string;
  deploymentUrl: string;
}

interface ProjectRuntimeState {
  baseline: BaselineProjectConfig;
  name: string;
  category: string;
  description: string;
  projectGoal?: string;
  deploymentUrl: string;
  features: ProjectFeatureItem[];
  techStack: string[];
  version: string | null;
  lastUpdated: string | null;
  lastUpdatedSource: 'metadata' | 'deployment_header' | null;
  releaseNotes: ProjectReleaseNote[];
  screenshots: ProjectScreenshot[];
  availability: ProjectAvailabilityStatus;
  httpStatus: number | null;
  metadataSource: 'live_metadata' | 'deployment_only' | 'baseline';
  metadataEndpoint: string | null;
  lastSyncedAt: string | null;
  isRefreshing: boolean;
  syncNotice: string | null;
  usingCachedFallback: boolean;
}

const CACHE_STORAGE_KEY = 'portfolio-projects-sync-v1';
const AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const FOCUS_REFRESH_COOLDOWN_MS = 20 * 1000; // Prevent burst requests on rapid tab switching
const CLIENT_FETCH_TIMEOUT_MS = 15000;

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafeAssetOrApprovedUrl(
  raw: string | undefined,
  approvedHost: string
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === approvedHost.toLowerCase()
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatDateTimeShort(iso: string | null): string {
  if (!iso) return 'Not available';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Not available';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Not yet synced';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Not yet synced';
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(ts));
  } catch {
    return iso;
  }
}

function formatFullTimestamp(iso: string | null): string {
  if (!iso) return 'Not published';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Not published';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return iso;
  }
}

function readCacheStore(): Partial<Record<ApprovedProjectId, CachedProjectRecord>> {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Partial<Record<ApprovedProjectId, CachedProjectRecord>>;
  } catch {
    return {};
  }
}

function writeCacheRecord(projectId: ApprovedProjectId, record: CachedProjectRecord): void {
  try {
    const current = readCacheStore();
    current[projectId] = record;
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore private-browsing storage restrictions
  }
}

function buildStateFromSources(
  baseline: BaselineProjectConfig,
  metadata: LiveSyncedMetadata | null,
  options: {
    availability: ProjectAvailabilityStatus;
    httpStatus: number | null;
    metadataSource: 'live_metadata' | 'deployment_only' | 'baseline';
    metadataEndpoint: string | null;
    deploymentLastModified: string | null;
    deploymentUrl?: string;
    lastSyncedAt: string | null;
    isRefreshing: boolean;
    syncNotice: string | null;
    usingCachedFallback: boolean;
  }
): ProjectRuntimeState {
  const safeDeploymentUrl =
    sanitizeSafeAssetOrApprovedUrl(
      metadata?.deploymentUrl || options.deploymentUrl,
      baseline.approvedHost
    ) || baseline.deploymentUrl;

  const syncedShots: ProjectScreenshot[] = [];
  if (Array.isArray(metadata?.screenshots)) {
    for (const shot of metadata.screenshots) {
      const safeUrl = sanitizeSafeAssetOrApprovedUrl(shot?.url, baseline.approvedHost);
      if (safeUrl) {
        syncedShots.push({
          url: safeUrl,
          alt: shot.alt || `${baseline.name} screenshot`,
          ...(shot.caption ? { caption: shot.caption } : {}),
        });
      }
    }
  }

  let lastUpdated: string | null = null;
  let lastUpdatedSource: 'metadata' | 'deployment_header' | null = null;
  if (metadata?.lastUpdated && !Number.isNaN(Date.parse(metadata.lastUpdated))) {
    lastUpdated = metadata.lastUpdated;
    lastUpdatedSource = 'metadata';
  } else if (
    options.deploymentLastModified &&
    !Number.isNaN(Date.parse(options.deploymentLastModified))
  ) {
    lastUpdated = options.deploymentLastModified;
    lastUpdatedSource = 'deployment_header';
  }

  const features =
    Array.isArray(metadata?.features) && metadata.features.length > 0
      ? metadata.features
      : baseline.features;

  const techStack = Array.isArray(metadata?.techStack)
    ? metadata.techStack.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  const releaseNotes = Array.isArray(metadata?.releaseNotes)
    ? metadata.releaseNotes.filter(
        (item): item is ProjectReleaseNote =>
          Boolean(item && typeof item.summary === 'string' && item.summary.trim().length > 0)
      )
    : [];

  return {
    baseline,
    name: metadata?.name || baseline.name,
    category: metadata?.category || baseline.category,
    description: metadata?.description || baseline.description,
    projectGoal: metadata?.projectGoal || baseline.projectGoal,
    deploymentUrl: safeDeploymentUrl,
    features,
    techStack,
    version: metadata?.version || null,
    lastUpdated,
    lastUpdatedSource,
    releaseNotes,
    screenshots: syncedShots,
    availability: options.availability,
    httpStatus: options.httpStatus,
    metadataSource: options.metadataSource,
    metadataEndpoint: options.metadataEndpoint,
    lastSyncedAt: options.lastSyncedAt,
    isRefreshing: options.isRefreshing,
    syncNotice: options.syncNotice,
    usingCachedFallback: options.usingCachedFallback,
  };
}

function getStatusMeta(status: ProjectAvailabilityStatus): {
  label: string;
  cssClass: string;
  ariaLabel: string;
} {
  switch (status) {
    case 'online':
      return {
        label: 'Online',
        cssClass: 'proj-status--online',
        ariaLabel: 'Live deployment status: Online',
      };
    case 'offline':
      return {
        label: 'Offline',
        cssClass: 'proj-status--offline',
        ariaLabel: 'Live deployment status: Offline',
      };
    case 'checking':
      return {
        label: 'Checking',
        cssClass: 'proj-status--checking',
        ariaLabel: 'Live deployment status: Checking',
      };
    default:
      return {
        label: 'Unable to verify',
        cssClass: 'proj-status--unknown',
        ariaLabel: 'Live deployment status: Unable to verify',
      };
  }
}

function getDomainLabel(url: string, fallbackHost: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return fallbackHost;
  }
}

function renderCardHtml(state: ProjectRuntimeState): string {
  const statusMeta = getStatusMeta(state.availability);
  const domain = getDomainLabel(state.deploymentUrl, state.baseline.approvedHost);
  const countStr = String(state.features.length).padStart(2, '0');
  const countLabel = `${countStr} ${state.baseline.featureCountLabel}`;

  // Use live synchronized screenshot first if published, otherwise verified local thumbnail (if configured)
  const heroShot = state.screenshots[0]
    ? { url: state.screenshots[0].url, alt: state.screenshots[0].alt }
    : state.baseline.thumbnailUrl
      ? {
          url: state.baseline.thumbnailUrl,
          alt: state.baseline.thumbnailAlt || `${state.name} preview`,
        }
      : null;

  const isLocalThumb = !state.screenshots[0] && Boolean(state.baseline.thumbnailUrl);
  const thumbnailHtml = heroShot
    ? `
      <div class="project-thumb-frame">
        <img
          src="${esc(heroShot.url)}"
          alt="${esc(heroShot.alt)}"
          class="project-thumb-img"
          ${isLocalThumb ? 'width="1376" height="768"' : ''}
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
        />
      </div>
    `
    : '';

  const goalHtml = state.projectGoal
    ? `
      <div class="project-goal">
        <p class="project-goal-label">Project Goal</p>
        <p class="project-goal-text">${esc(state.projectGoal)}</p>
      </div>
    `
    : '';

  const hasDescriptions = state.features.some((f) => Boolean(f.description));
  const useDetailedCards = Boolean(state.baseline.detailedModulesLayout && hasDescriptions);
  const featuresHtml = useDetailedCards
    ? `
      <div class="modules-grid">
        ${state.features
          .map((item, idx) => {
            const isOddLast =
              state.features.length % 2 === 1 && idx === state.features.length - 1;
            return `
              <div class="module-card${isOddLast ? ' module-span-2' : ''}">
                <span class="module-num mono-tabular">${String(idx + 1).padStart(2, '0')}</span>
                <div>
                  <h4 class="module-title">${esc(item.title)}</h4>
                  ${item.description ? `<p class="module-desc">${esc(item.description)}</p>` : ''}
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `
    : `
      <ul class="project-feature-list">
        ${state.features
          .map((item, idx) => {
            const isOddLast =
              state.features.length % 2 === 1 && idx === state.features.length - 1;
            return `
              <li class="project-feature-item${isOddLast ? ' project-feature-span-2' : ''}">
                <span class="module-num mono-tabular">${String(idx + 1).padStart(2, '0')}</span>
                <span class="project-feature-text">${esc(item.title)}</span>
              </li>
            `;
          })
          .join('')}
      </ul>
    `;

  const techBadgesHtml =
    state.techStack.length > 0
      ? `
        <div class="project-tech-block">
          <p class="project-sub-label">Technology Stack</p>
          <div class="project-tech-list">
            ${state.techStack
              .map((tech) => `<span class="project-tech-badge">${esc(tech)}</span>`)
              .join('')}
          </div>
        </div>
      `
      : '';

  const versionDisplay = state.version ? esc(state.version) : 'Not published';
  const updatedLabel =
    state.lastUpdatedSource === 'metadata'
      ? 'Last Updated'
      : state.lastUpdatedSource === 'deployment_header'
        ? 'Last Deployed'
        : 'Last Updated';
  const updatedDisplay = state.lastUpdated
    ? esc(formatDateTimeShort(state.lastUpdated))
    : 'Not published';

  const syncNoticeHtml = state.syncNotice
    ? `<p class="project-sync-notice" role="status">${esc(state.syncNotice)}</p>`
    : '';

  return `
    <article class="project-shell" data-project-card="${esc(state.baseline.id)}">
      <div class="project-inner">
        <div class="project-status-bar">
          <span
            class="proj-status ${statusMeta.cssClass}"
            role="status"
            aria-label="${esc(statusMeta.ariaLabel)}"
          >
            ${
              state.availability === 'checking'
                ? '<span class="proj-status-spinner" aria-hidden="true"></span>'
                : '<span class="proj-status-dot" aria-hidden="true"></span>'
            }
            <span>${esc(statusMeta.label)}</span>
          </span>

          <span class="project-sync-stamp mono-tabular">
            ${
              state.lastSyncedAt
                ? `Synced ${esc(formatSyncTime(state.lastSyncedAt))}`
                : state.isRefreshing
                  ? 'Syncing...'
                  : 'Pending sync'
            }
          </span>
        </div>

        ${thumbnailHtml}

        <div class="project-head">
          <p class="project-meta-line">
            <span class="project-category">${esc(state.category)}</span>
          </p>
          <h3 class="project-title">${esc(state.name)}</h3>
          <p class="project-desc">${esc(state.description)}</p>
          ${goalHtml}
        </div>

        <div class="project-telemetry-grid">
          <div class="project-telemetry-item">
            <span class="project-telemetry-label">Version</span>
            <span class="project-telemetry-val mono-tabular">${versionDisplay}</span>
          </div>
          <div class="project-telemetry-item">
            <span class="project-telemetry-label">${esc(updatedLabel)}</span>
            <span class="project-telemetry-val mono-tabular">${updatedDisplay}</span>
          </div>
          <div class="project-telemetry-item">
            <span class="project-telemetry-label">Metadata</span>
            <span class="project-telemetry-val">
              ${
                state.metadataSource === 'live_metadata'
                  ? 'Live Endpoint'
                  : state.metadataSource === 'deployment_only'
                    ? 'Live Checked'
                    : 'Verified Baseline'
              }
            </span>
          </div>
        </div>

        ${techBadgesHtml}

        <div class="project-modules-block">
          <div class="modules-head">
            <span>Key Features</span>
            <span class="mono-tabular modules-count">${esc(countLabel)}</span>
          </div>
          ${featuresHtml}
        </div>

        ${syncNoticeHtml}

        <div class="project-actions">
          <div class="project-actions-group">
            <a
              href="${esc(state.deploymentUrl)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-primary btn-sm"
            >
              <span>View Live Project</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M15 3h6v6"></path>
                <path d="M10 14 21 3"></path>
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
              </svg>
            </a>

            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-project-details="${esc(state.baseline.id)}"
            >
              View Details
            </button>

            <button
              type="button"
              class="btn btn-secondary btn-sm project-refresh-btn${state.isRefreshing ? ' is-loading' : ''}"
              data-project-refresh="${esc(state.baseline.id)}"
              ${state.isRefreshing ? 'disabled aria-busy="true"' : ''}
              aria-label="Refresh ${esc(state.name)} metadata and status"
            >
              <svg class="project-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
                <path d="M21 3v6h-6"></path>
              </svg>
              <span>${state.isRefreshing ? 'Refreshing...' : 'Refresh Project'}</span>
            </button>
          </div>
          <span class="project-domain mono-tabular">${esc(domain)}</span>
        </div>
      </div>
    </article>
  `;
}

function renderDetailsModalContent(state: ProjectRuntimeState): string {
  const statusMeta = getStatusMeta(state.availability);
  const allShots: ProjectScreenshot[] =
    state.screenshots.length > 0
      ? state.screenshots
      : state.baseline.thumbnailUrl
        ? [
            {
              url: state.baseline.thumbnailUrl,
              alt: state.baseline.thumbnailAlt || `${state.name} preview`,
              caption: 'Project overview graphic',
            },
          ]
        : [];

  const shotsHtml =
    allShots.length > 0
      ? `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Project Preview${allShots.length > 1 ? 's' : ''}</h4>
          <div class="proj-detail-shots">
            ${allShots
              .map(
                (shot) => `
                  <figure class="proj-detail-shot-card">
                    <img
                      src="${esc(shot.url)}"
                      alt="${esc(shot.alt)}"
                      class="proj-detail-shot-img"
                      loading="lazy"
                      decoding="async"
                      referrerpolicy="no-referrer"
                    />
                    ${shot.caption ? `<figcaption class="proj-detail-shot-cap">${esc(shot.caption)}</figcaption>` : ''}
                  </figure>
                `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

  const techHtml =
    state.techStack.length > 0
      ? `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Technology Stack</h4>
          <div class="project-tech-list">
            ${state.techStack
              .map((tech) => `<span class="project-tech-badge">${esc(tech)}</span>`)
              .join('')}
          </div>
        </div>
      `
      : `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Technology Stack</h4>
          <p class="proj-detail-empty">
            No technology stack has been published by <code>/api/project-info</code> yet. Once published on the live deployment, badges sync here automatically.
          </p>
        </div>
      `;

  const releaseNotesHtml =
    state.releaseNotes.length > 0
      ? `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Release Notes</h4>
          <ul class="proj-release-list">
            ${state.releaseNotes
              .map(
                (note) => `
                  <li class="proj-release-item">
                    <div class="proj-release-meta mono-tabular">
                      ${note.version ? `<span>${esc(note.version)}</span>` : ''}
                      ${note.date ? `<span>${esc(formatDateTimeShort(note.date))}</span>` : ''}
                    </div>
                    <p>${esc(note.summary)}</p>
                  </li>
                `
              )
              .join('')}
          </ul>
        </div>
      `
      : `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Release Notes</h4>
          <p class="proj-detail-empty">
            No release notes published yet. Add <code>releaseNotes</code> to this project's <code>/api/project-info</code> or <code>/project-info.json</code> to display them here automatically.
          </p>
        </div>
      `;

  return `
    <div class="proj-detail-top">
      <div class="proj-detail-badges">
        <span class="proj-status ${statusMeta.cssClass}">
          <span class="proj-status-dot" aria-hidden="true"></span>
          <span>${esc(statusMeta.label)}</span>
        </span>
        <span class="proj-detail-meta-text">${esc(state.category)}</span>
      </div>
      <p class="proj-detail-desc">${esc(state.description)}</p>
      ${
        state.projectGoal
          ? `<div class="project-goal"><p class="project-goal-label">Project Goal</p><p class="project-goal-text">${esc(state.projectGoal)}</p></div>`
          : ''
      }
    </div>

    ${shotsHtml}

    <div class="proj-detail-section">
      <h4 class="proj-detail-heading">Synchronization &amp; Deployment Metadata</h4>
      <dl class="proj-detail-dl">
        <div>
          <dt>Deployment URL</dt>
          <dd><a href="${esc(state.deploymentUrl)}" target="_blank" rel="noopener noreferrer" class="inline-link mono-tabular">${esc(state.deploymentUrl)}</a></dd>
        </div>
        <div>
          <dt>Availability</dt>
          <dd>${esc(statusMeta.label)}${state.httpStatus ? ` <span class="mono-tabular">(HTTP ${esc(state.httpStatus)})</span>` : ''}</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd class="mono-tabular">${state.version ? esc(state.version) : 'Not published by endpoint'}</dd>
        </div>
        <div>
          <dt>${state.lastUpdatedSource === 'deployment_header' ? 'Last Deployed (HTTP Header)' : 'Last Updated'}</dt>
          <dd class="mono-tabular">${state.lastUpdated ? esc(formatFullTimestamp(state.lastUpdated)) : 'Not published'}</dd>
        </div>
        <div>
          <dt>Metadata Source</dt>
          <dd>${
            state.metadataEndpoint
              ? `<span class="mono-tabular">${esc(state.metadataEndpoint)}</span>`
              : 'Live deployment verified (awaiting <code>/api/project-info</code> or <code>/project-info.json</code>)'
          }</dd>
        </div>
        <div>
          <dt>Last Successful Sync</dt>
          <dd class="mono-tabular">${esc(formatFullTimestamp(state.lastSyncedAt))}</dd>
        </div>
      </dl>
    </div>

    <div class="proj-detail-section">
      <h4 class="proj-detail-heading">Verified Key Features (${String(state.features.length).padStart(2, '0')})</h4>
      <ul class="proj-detail-features">
        ${state.features
          .map(
            (feat, i) => `
              <li>
                <span class="module-num mono-tabular">${String(i + 1).padStart(2, '0')}</span>
                <div>
                  <strong>${esc(feat.title)}</strong>
                  ${feat.description ? `<p>${esc(feat.description)}</p>` : ''}
                </div>
              </li>
            `
          )
          .join('')}
      </ul>
    </div>

    ${techHtml}
    ${releaseNotesHtml}
  `;
}

export function initProjectsSync(onDomUpdated?: (scope: HTMLElement) => void): void {
  const mount = document.getElementById('projects-app');
  if (!mount) return;

  const modal = document.getElementById('project-details-modal');
  const modalTitle = document.getElementById('project-details-title');
  const modalBody = document.getElementById('project-details-body');
  const modalLiveLink = document.getElementById('project-details-live') as HTMLAnchorElement | null;
  const modalRefreshBtn = document.getElementById(
    'project-details-refresh'
  ) as HTMLButtonElement | null;

  let activeModalProjectId: ApprovedProjectId | null = null;
  let lastTriggerEl: HTMLElement | null = null;
  let lastGlobalSyncAt = 0;
  const inFlightSyncIds = new Set<ApprovedProjectId>();

  // Hydrate initial state from baseline + last valid localStorage cache (with status = Checking)
  const cachedStore = readCacheStore();
  const stateMap = new Map<ApprovedProjectId, ProjectRuntimeState>();

  for (const baseline of APPROVED_PROJECTS) {
    const cached = cachedStore[baseline.id];
    const initialState = buildStateFromSources(baseline, cached?.metadata || null, {
      availability: 'checking',
      httpStatus: null,
      metadataSource: cached?.metadataSource || 'baseline',
      metadataEndpoint: cached?.metadataEndpoint || null,
      deploymentLastModified: cached?.deploymentLastModified || null,
      deploymentUrl: cached?.deploymentUrl,
      lastSyncedAt: cached?.lastSyncedAt || null,
      isRefreshing: true,
      syncNotice: null,
      usingCachedFallback: Boolean(cached),
    });
    stateMap.set(baseline.id, initialState);
  }

  function renderAll(): void {
    const states = APPROVED_PROJECTS.map((p) => stateMap.get(p.id)!);
    const anyRefreshing = states.some((s) => s.isRefreshing);
    const latestSync = states
      .map((s) => s.lastSyncedAt)
      .filter((v): v is string => Boolean(v))
      .sort()
      .pop() || null;

    mount!.innerHTML = `
      <div class="projects-sync-bar">
        <div class="projects-sync-info">
          <span class="projects-sync-dot${anyRefreshing ? ' is-busy' : ''}" aria-hidden="true"></span>
          <span class="projects-sync-label">
            ${
              anyRefreshing
                ? 'Synchronizing live project status &amp; metadata...'
                : latestSync
                  ? `Auto-sync active (every 5 min &amp; on tab focus) &middot; Last synced <span class="mono-tabular">${esc(formatSyncTime(latestSync))}</span>`
                  : 'Auto-sync active (every 5 min &amp; on tab focus)'
            }
          </span>
        </div>
        <button
          type="button"
          class="btn btn-secondary btn-xs project-refresh-btn${anyRefreshing ? ' is-loading' : ''}"
          data-project-refresh="all"
          ${anyRefreshing ? 'disabled aria-busy="true"' : ''}
        >
          <svg class="project-refresh-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
            <path d="M21 3v6h-6"></path>
          </svg>
          <span>${anyRefreshing ? 'Syncing...' : 'Sync All'}</span>
        </button>
      </div>

      <div class="projects-grid">
        ${states.map((s) => renderCardHtml(s)).join('')}
      </div>
    `;

    if (onDomUpdated) {
      onDomUpdated(mount!);
    }

    if (activeModalProjectId && modal?.classList.contains('open')) {
      renderModal(activeModalProjectId);
    }
  }

  function renderModal(projectId: ApprovedProjectId): void {
    const state = stateMap.get(projectId);
    if (!state || !modalTitle || !modalBody) return;
    modalTitle.textContent = state.name;
    modalBody.innerHTML = renderDetailsModalContent(state);
    if (modalLiveLink) {
      modalLiveLink.href = state.deploymentUrl;
    }
    if (modalRefreshBtn) {
      modalRefreshBtn.disabled = state.isRefreshing;
      modalRefreshBtn.textContent = state.isRefreshing ? 'Refreshing...' : 'Refresh Project';
      modalRefreshBtn.setAttribute('data-modal-project-id', state.baseline.id);
    }
  }

  function openDetailsModal(projectId: ApprovedProjectId, trigger?: HTMLElement | null): void {
    if (!modal) return;
    activeModalProjectId = projectId;
    lastTriggerEl = trigger || null;
    renderModal(projectId);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    const closeBtn = modal.querySelector('[data-close-project-modal]') as HTMLElement | null;
    if (closeBtn) closeBtn.focus();
  }

  function closeDetailsModal(): void {
    if (!modal || !modal.classList.contains('open')) return;
    modal.classList.remove('open');
    activeModalProjectId = null;
    document.body.style.overflow = '';
    document.body.classList.remove('modal-open');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  }

  function applyServerResult(item: ServerSyncItem): void {
    const prev = stateMap.get(item.projectId);
    if (!prev) return;

    const existingCache = readCacheStore()[item.projectId];
    const hasFreshMetadata = Boolean(item.metadata);
    const effectiveMetadata = hasFreshMetadata
      ? item.metadata
      : existingCache?.metadata || null;

    const effectiveSource: 'live_metadata' | 'deployment_only' | 'baseline' =
      hasFreshMetadata
        ? 'live_metadata'
        : existingCache?.metadata
          ? 'live_metadata'
          : item.availability === 'online'
            ? 'deployment_only'
            : prev.metadataSource;

    const effectiveEndpoint =
      item.metadataEndpoint || existingCache?.metadataEndpoint || null;

    const effectiveLastMod =
      item.deploymentLastModified || existingCache?.deploymentLastModified || null;

    const syncSucceeded =
      item.availability === 'online' ||
      item.availability === 'offline' ||
      hasFreshMetadata;

    const syncedAt = syncSucceeded ? item.checkedAt : prev.lastSyncedAt;

    if (syncSucceeded) {
      writeCacheRecord(item.projectId, {
        metadata: effectiveMetadata,
        metadataSource: effectiveSource === 'live_metadata' ? 'live_metadata' : 'deployment_only',
        metadataEndpoint: effectiveEndpoint,
        deploymentLastModified: effectiveLastMod,
        lastSyncedAt: item.checkedAt,
        deploymentUrl: item.deploymentUrl || prev.deploymentUrl,
      });
    }

    let notice: string | null = null;
    if (item.availability === 'unable_to_verify') {
      notice = prev.lastSyncedAt
        ? 'Unable to verify right now — showing last valid project information.'
        : 'Unable to verify live status right now — showing verified project baseline.';
    } else if (item.availability === 'offline') {
      notice = item.error || 'Live deployment appears offline — showing last valid project information.';
    }

    const updated = buildStateFromSources(prev.baseline, effectiveMetadata, {
      availability: item.availability,
      httpStatus: item.httpStatus,
      metadataSource: effectiveSource,
      metadataEndpoint: effectiveEndpoint,
      deploymentLastModified: effectiveLastMod,
      deploymentUrl: item.deploymentUrl,
      lastSyncedAt: syncedAt,
      isRefreshing: false,
      syncNotice: notice,
      usingCachedFallback: !hasFreshMetadata && Boolean(existingCache?.metadata),
    });

    stateMap.set(item.projectId, updated);
  }

  function applySyncFailure(projectIds: ApprovedProjectId[]): void {
    for (const id of projectIds) {
      const prev = stateMap.get(id);
      if (!prev) continue;
      stateMap.set(id, {
        ...prev,
        availability: 'unable_to_verify',
        isRefreshing: false,
        syncNotice: prev.lastSyncedAt
          ? 'Network error during sync — preserved last valid project information.'
          : 'Unable to reach sync endpoint right now — showing verified project baseline.',
      });
    }
  }

  async function syncProjects(target: ApprovedProjectId | 'all', force = false): Promise<void> {
    const requestedIds: ApprovedProjectId[] =
      target === 'all' ? ['jobhub-pro', 'healthlead-ai'] : [target];
    const ids = requestedIds.filter((id) => !inFlightSyncIds.has(id));
    if (ids.length === 0) return;

    const effectiveTarget: ApprovedProjectId | 'all' =
      ids.length === 2 ? 'all' : ids[0];

    if (effectiveTarget === 'all') {
      lastGlobalSyncAt = Date.now();
    }

    for (const id of ids) {
      inFlightSyncIds.add(id);
      const prev = stateMap.get(id);
      if (!prev) continue;
      stateMap.set(id, {
        ...prev,
        availability: 'checking',
        isRefreshing: true,
        syncNotice: null,
      });
    }
    renderAll();

    try {
      const params = new URLSearchParams();
      params.set('projectId', effectiveTarget);
      if (force) params.set('force', '1');
      params.set('_t', Date.now().toString(36));

      const response = await fetch(`/api/project-sync?${params.toString()}`, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
        signal: AbortSignal.timeout(CLIENT_FETCH_TIMEOUT_MS),
      });

      if (!response.ok) {
        applySyncFailure(ids);
        return;
      }

      const payload = (await response.json()) as {
        ok?: boolean;
        project?: ServerSyncItem;
        projects?: ServerSyncItem[];
      };

      if (!payload.ok) {
        applySyncFailure(ids);
        return;
      }

      if (effectiveTarget === 'all' && Array.isArray(payload.projects)) {
        for (const item of payload.projects) {
          applyServerResult(item);
        }
        lastGlobalSyncAt = Date.now();
      } else if (payload.project) {
        applyServerResult(payload.project);
      } else {
        applySyncFailure(ids);
      }
    } catch {
      applySyncFailure(ids);
    } finally {
      for (const id of ids) {
        inFlightSyncIds.delete(id);
      }
      renderAll();
    }
  }

  // Event delegation on #projects-app
  mount.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const refreshBtn = target.closest('[data-project-refresh]') as HTMLElement | null;
    if (refreshBtn) {
      const id = refreshBtn.getAttribute('data-project-refresh');
      if (id === 'all' || id === 'jobhub-pro' || id === 'healthlead-ai') {
        void syncProjects(id, true);
      }
      return;
    }

    const detailsBtn = target.closest('[data-project-details]') as HTMLElement | null;
    if (detailsBtn) {
      const id = detailsBtn.getAttribute('data-project-details');
      if (id === 'jobhub-pro' || id === 'healthlead-ai') {
        openDetailsModal(id, detailsBtn);
      }
    }
  });

  // Modal controls
  if (modal) {
    modal.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target === modal || target.closest('[data-close-project-modal]')) {
        closeDetailsModal();
      }
    });
  }

  if (modalRefreshBtn) {
    modalRefreshBtn.addEventListener('click', () => {
      if (activeModalProjectId) {
        void syncProjects(activeModalProjectId, true);
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal?.classList.contains('open')) {
      closeDetailsModal();
    }
  });

  // 1. Render immediately & sync on portfolio open
  renderAll();
  void syncProjects('all', false);

  // 2. Automatic 5-minute refresh while tab is open and visible
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void syncProjects('all', false);
    }
  }, AUTO_REFRESH_INTERVAL_MS);

  // 3. Refresh when user returns to browser tab (debounced to avoid rapid burst requests)
  const handleTabReturn = () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastGlobalSyncAt < FOCUS_REFRESH_COOLDOWN_MS) return;
    void syncProjects('all', false);
  };

  document.addEventListener('visibilitychange', handleTabReturn);
  window.addEventListener('focus', handleTabReturn);
}
