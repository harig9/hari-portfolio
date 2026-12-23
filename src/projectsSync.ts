import {
  PORTFOLIO_PROJECTS,
  PROJECT_FILTER_CATEGORIES,
  type ApprovedProjectId,
  type PortfolioProjectConfig,
  type PortfolioProjectId,
  type ProjectAvailabilityStatus,
  type ProjectFeatureItem,
  type ProjectFilterCategory,
  type ProjectReleaseNote,
  type ProjectScreenshot,
  type RailwayAnalyticsStats,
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
  config: PortfolioProjectConfig;
  name: string;
  description: string;
  projectGoal: string;
  deploymentUrl: string | null;
  features: readonly ProjectFeatureItem[];
  techStack: readonly string[];
  version: string | null;
  lastUpdated: string | null;
  lastUpdatedSource: 'metadata' | 'deployment_header' | null;
  releaseNotes: ProjectReleaseNote[];
  screenshots: ProjectScreenshot[];
  availability: ProjectAvailabilityStatus | 'not_applicable';
  httpStatus: number | null;
  metadataSource: 'live_metadata' | 'deployment_only' | 'baseline';
  metadataEndpoint: string | null;
  lastSyncedAt: string | null;
  isRefreshing: boolean;
  syncNotice: string | null;
}

type FilterValue = 'all' | ProjectFilterCategory;

const CACHE_STORAGE_KEY = 'portfolio-projects-sync-v1';
const AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const FOCUS_REFRESH_COOLDOWN_MS = 20 * 1000;
const CLIENT_FETCH_TIMEOUT_MS = 15000;

const SYNC_ENABLED_IDS: ApprovedProjectId[] = PORTFOLIO_PROJECTS.filter(
  (p): p is PortfolioProjectConfig & { id: ApprovedProjectId } =>
    p.syncEnabled && (p.id === 'jobhub-pro' || p.id === 'healthlead-ai')
).map((p) => p.id);

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatPct(part: number, total: number): string {
  if (!total || total <= 0) return '0.00%';
  return `${((part / total) * 100).toFixed(2)}%`;
}

function isApprovedSyncId(id: string | null): id is ApprovedProjectId {
  return id === 'jobhub-pro' || id === 'healthlead-ai';
}

function isPortfolioProjectId(id: string | null): id is PortfolioProjectId {
  return PORTFOLIO_PROJECTS.some((p) => p.id === id);
}

function sanitizeSafeAssetOrApprovedUrl(
  raw: string | undefined,
  approvedHost?: string
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }

  if (!approvedHost) return null;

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
    // Ignore storage errors in private mode
  }
}

function buildStateFromConfig(
  config: PortfolioProjectConfig,
  metadata: LiveSyncedMetadata | null = null,
  options?: {
    availability: ProjectAvailabilityStatus | 'not_applicable';
    httpStatus: number | null;
    metadataSource: 'live_metadata' | 'deployment_only' | 'baseline';
    metadataEndpoint: string | null;
    deploymentLastModified: string | null;
    deploymentUrl?: string;
    lastSyncedAt: string | null;
    isRefreshing: boolean;
    syncNotice: string | null;
  }
): ProjectRuntimeState {
  const safeDeploymentUrl = config.deploymentUrl
    ? sanitizeSafeAssetOrApprovedUrl(
        metadata?.deploymentUrl || options?.deploymentUrl,
        config.approvedHost
      ) || config.deploymentUrl
    : null;

  const syncedShots: ProjectScreenshot[] = [];
  if (config.approvedHost && Array.isArray(metadata?.screenshots)) {
    for (const shot of metadata.screenshots) {
      const safeUrl = sanitizeSafeAssetOrApprovedUrl(shot?.url, config.approvedHost);
      if (safeUrl) {
        syncedShots.push({
          url: safeUrl,
          alt: shot.alt || `${config.name} screenshot`,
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
    options?.deploymentLastModified &&
    !Number.isNaN(Date.parse(options.deploymentLastModified))
  ) {
    lastUpdated = options.deploymentLastModified;
    lastUpdatedSource = 'deployment_header';
  }

  const features =
    Array.isArray(metadata?.features) && metadata.features.length > 0
      ? metadata.features
      : config.features;

  const techStack =
    Array.isArray(metadata?.techStack) && metadata.techStack.length > 0
      ? metadata.techStack.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : config.techStack;

  const releaseNotes = Array.isArray(metadata?.releaseNotes)
    ? metadata.releaseNotes.filter(
        (item): item is ProjectReleaseNote =>
          Boolean(item && typeof item.summary === 'string' && item.summary.trim().length > 0)
      )
    : [];

  return {
    config,
    name: metadata?.name || config.name,
    description: metadata?.description || config.description,
    projectGoal: metadata?.projectGoal || config.projectGoal,
    deploymentUrl: safeDeploymentUrl,
    features,
    techStack,
    version: metadata?.version || null,
    lastUpdated,
    lastUpdatedSource,
    releaseNotes,
    screenshots: syncedShots,
    availability: options?.availability ?? (config.syncEnabled ? 'checking' : 'not_applicable'),
    httpStatus: options?.httpStatus ?? null,
    metadataSource: options?.metadataSource ?? 'baseline',
    metadataEndpoint: options?.metadataEndpoint ?? null,
    lastSyncedAt: options?.lastSyncedAt ?? null,
    isRefreshing: options?.isRefreshing ?? false,
    syncNotice: options?.syncNotice ?? null,
  };
}

function getAvailabilityMeta(status: ProjectAvailabilityStatus): {
  label: string;
  cssClass: string;
  ariaLabel: string;
} {
  switch (status) {
    case 'online':
      return {
        label: 'Live Online',
        cssClass: 'proj-status--online',
        ariaLabel: 'Live deployment status: Online',
      };
    case 'offline':
      return {
        label: 'Demo Offline',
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
        label: 'Unverified',
        cssClass: 'proj-status--unknown',
        ariaLabel: 'Live deployment status: Unable to verify',
      };
  }
}

function getOwnershipBadgeClass(group: PortfolioProjectConfig['ownershipGroup']): string {
  if (group === 'personal') return 'proj-badge--personal';
  if (group === 'internship') return 'proj-badge--internship';
  return 'proj-badge--academic';
}

function getDevStatusClass(status: PortfolioProjectConfig['devStatus']): string {
  if (status === 'Active') return 'proj-dev-status--active';
  if (status === 'Completed') return 'proj-dev-status--completed';
  return 'proj-dev-status--progress';
}

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function renderVisualBanner(state: ProjectRuntimeState): string {
  const heroShot = state.screenshots[0]
    ? { url: state.screenshots[0].url, alt: state.screenshots[0].alt }
    : state.config.thumbnailUrl
      ? {
          url: state.config.thumbnailUrl,
          alt: state.config.thumbnailAlt || `${state.name} preview`,
        }
      : null;

  if (heroShot) {
    const isLocalThumb = !state.screenshots[0] && Boolean(state.config.thumbnailUrl);
    return `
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
    `;
  }

  const icons: Record<PortfolioProjectConfig['visualTheme'], string> = {
    career: `
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2" y="7" width="20" height="14" rx="2"></rect>
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"></path>
        <path d="M2 13h20"></path>
        <path d="M9 13v2"></path>
        <path d="M15 13v2"></path>
      </svg>
    `,
    health: `
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>
      </svg>
    `,
    erp: `
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
        <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
      </svg>
    `,
    analytics: `
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 3v18h18"></path>
        <path d="M18 17V9"></path>
        <path d="M13 17V5"></path>
        <path d="M8 17v-3"></path>
      </svg>
    `,
  };

  const labels: Record<PortfolioProjectConfig['visualTheme'], { eyebrow: string; caption: string }> = {
    career: {
      eyebrow: 'AI Career Platform',
      caption: 'Job Tracker · Resume Builder · ATS & Coaching',
    },
    health: {
      eyebrow: 'Healthcare Intelligence',
      caption: 'Lead Discovery · Digital Presence · Opportunities',
    },
    erp: {
      eyebrow: 'Smart College ERP',
      caption: 'Academics · Services · Fees · Campus Portal',
    },
    analytics: {
      eyebrow: 'Python Data Pipeline',
      caption: '186,074 Records · 11,113 Validated Routes',
    },
  };

  const theme = state.config.visualTheme;
  return `
    <div class="project-visual-banner project-visual--${theme}" aria-hidden="true">
      <div class="project-visual-grid"></div>
      <div class="project-visual-orb project-visual-orb--a"></div>
      <div class="project-visual-orb project-visual-orb--b"></div>
      <div class="project-visual-content">
        <div class="project-visual-icon">${icons[theme]}</div>
        <div class="project-visual-text">
          <span class="project-visual-eyebrow mono-tabular">${esc(labels[theme].eyebrow)}</span>
          <span class="project-visual-caption">${esc(labels[theme].caption)}</span>
        </div>
      </div>
    </div>
  `;
}

function renderRailwayAnalyticsWidget(
  stats: RailwayAnalyticsStats,
  scope: 'card' | 'modal',
  activeSegment: 'short' | 'medium' | 'long' | null
): string {
  const segments = [
    {
      key: 'short' as const,
      label: 'Short Routes',
      count: stats.shortRoutes,
      pct: stats.totalRoutes > 0 ? (stats.shortRoutes / stats.totalRoutes) * 100 : 0,
      color: 'var(--rw-short)',
    },
    {
      key: 'medium' as const,
      label: 'Medium Routes',
      count: stats.mediumRoutes,
      pct: stats.totalRoutes > 0 ? (stats.mediumRoutes / stats.totalRoutes) * 100 : 0,
      color: 'var(--rw-medium)',
    },
    {
      key: 'long' as const,
      label: 'Long Routes',
      count: stats.longRoutes,
      pct: stats.totalRoutes > 0 ? (stats.longRoutes / stats.totalRoutes) * 100 : 0,
      color: 'var(--rw-long)',
    },
  ];

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const donutPaths = segments
    .map((seg) => {
      const dashLen = (seg.pct / 100) * circumference;
      const isSelected = activeSegment === seg.key;
      const isDimmed = activeSegment !== null && !isSelected;
      const path = `
        <circle
          cx="60"
          cy="60"
          r="${radius}"
          fill="none"
          stroke="${seg.color}"
          stroke-width="${isSelected ? '17' : '14'}"
          stroke-dasharray="${dashLen.toFixed(2)} ${circumference.toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          class="rw-donut-seg${isDimmed ? ' is-dimmed' : ''}${isSelected ? ' is-active' : ''}"
          data-rw-seg="${seg.key}"
          data-rw-scope="${scope}"
          tabindex="0"
          role="button"
          aria-label="${esc(`${seg.label}: ${formatNumber(seg.count)} (${seg.pct.toFixed(2)}%)`)}"
        ></circle>
      `;
      offset += dashLen;
      return path;
    })
    .join('');

  const activeSegObj = activeSegment ? segments.find((s) => s.key === activeSegment) : null;
  const centerPrimary = activeSegObj
    ? formatNumber(activeSegObj.count)
    : formatNumber(stats.totalRoutes);
  const centerSecondary = activeSegObj ? `${activeSegObj.pct.toFixed(1)}%` : 'Routes';

  const maxCount = Math.max(...segments.map((s) => s.count), 1);

  return `
    <div class="railway-preview railway-preview--${scope}" data-rw-container="${scope}">
      <div class="railway-kpis">
        <div class="railway-kpi-card">
          <span class="railway-kpi-label">Dataset Records</span>
          <span class="railway-kpi-val mono-tabular">${esc(formatNumber(stats.datasetRecords))}</span>
          <span class="railway-kpi-sub mono-tabular">${esc(stats.datasetColumns)} columns</span>
        </div>
        <div class="railway-kpi-card">
          <span class="railway-kpi-label">Total Routes</span>
          <span class="railway-kpi-val mono-tabular">${esc(formatNumber(stats.totalRoutes))}</span>
          <span class="railway-kpi-sub">Classified by distance</span>
        </div>
        <div class="railway-kpi-card">
          <span class="railway-kpi-label">Route Validation</span>
          <span class="railway-kpi-val railway-kpi-val--valid mono-tabular">${esc(formatPct(stats.validRoutes, stats.totalRoutes))}</span>
          <span class="railway-kpi-sub mono-tabular">${esc(formatNumber(stats.validRoutes))} valid &middot; ${esc(stats.invalidStationOrderRoutes)} invalid</span>
        </div>
      </div>

      <div class="railway-charts-grid">
        <div class="railway-chart-panel">
          <p class="railway-chart-title">Route Classification Share</p>
          <div class="railway-donut-wrap">
            <svg viewBox="0 0 120 120" class="railway-donut" role="img" aria-label="Route classification donut chart">
              <circle cx="60" cy="60" r="${radius}" fill="none" stroke="var(--border-hairline)" stroke-width="14"></circle>
              <g transform="rotate(-90 60 60)">${donutPaths}</g>
              <text x="60" y="57" text-anchor="middle" class="rw-donut-val mono-tabular">${esc(centerPrimary)}</text>
              <text x="60" y="71" text-anchor="middle" class="rw-donut-lbl">${esc(centerSecondary)}</text>
            </svg>
            <div class="railway-legend">
              ${segments
                .map((seg) => {
                  const isActive = activeSegment === seg.key;
                  return `
                    <button
                      type="button"
                      class="rw-legend-btn${isActive ? ' is-active' : ''}"
                      data-rw-seg="${seg.key}"
                      data-rw-scope="${scope}"
                      aria-pressed="${isActive ? 'true' : 'false'}"
                    >
                      <span class="rw-legend-dot" style="background:${seg.color};" aria-hidden="true"></span>
                      <span class="rw-legend-label">${esc(seg.label)}</span>
                      <span class="rw-legend-val mono-tabular">${esc(seg.pct.toFixed(1))}%</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>

        <div class="railway-chart-panel">
          <p class="railway-chart-title">Short, Medium &amp; Long Route Counts</p>
          <div class="railway-bars">
            ${segments
              .map((seg) => {
                const widthPct = (seg.count / maxCount) * 100;
                const isActive = activeSegment === seg.key;
                const isDimmed = activeSegment !== null && !isActive;
                return `
                  <button
                    type="button"
                    class="rw-bar-row${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}"
                    data-rw-seg="${seg.key}"
                    data-rw-scope="${scope}"
                    aria-pressed="${isActive ? 'true' : 'false'}"
                  >
                    <div class="rw-bar-head">
                      <span>${esc(seg.label)}</span>
                      <span class="mono-tabular"><strong>${esc(formatNumber(seg.count))}</strong> (${esc(formatPct(seg.count, stats.totalRoutes))})</span>
                    </div>
                    <div class="rw-bar-track" aria-hidden="true">
                      <div class="rw-bar-fill" style="width:${widthPct.toFixed(1)}%;background:${seg.color};"></div>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderCardHtml(
  state: ProjectRuntimeState,
  activeRailwaySeg: 'short' | 'medium' | 'long' | null
): string {
  const { config } = state;
  const ownershipClass = getOwnershipBadgeClass(config.ownershipGroup);
  const devStatusClass = getDevStatusClass(config.devStatus);
  const isOffline = state.availability === 'offline';
  const hasLiveDemo = Boolean(state.deploymentUrl);
  const canOpenLiveDemo = hasLiveDemo && !isOffline;

  const syncBarHtml = config.syncEnabled
    ? (() => {
        const availMeta = getAvailabilityMeta(state.availability === 'not_applicable' ? 'unable_to_verify' : state.availability);
        return `
          <div class="project-status-bar">
            <span
              class="proj-status ${availMeta.cssClass}"
              role="status"
              aria-label="${esc(availMeta.ariaLabel)}"
            >
              ${
                state.availability === 'checking'
                  ? '<span class="proj-status-spinner" aria-hidden="true"></span>'
                  : '<span class="proj-status-dot" aria-hidden="true"></span>'
              }
              <span>${esc(availMeta.label)}${state.httpStatus && state.availability === 'offline' ? ` (HTTP ${esc(state.httpStatus)})` : ''}</span>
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
        `;
      })()
    : '';

  const previewHtml =
    config.railwayAnalytics
      ? renderRailwayAnalyticsWidget(config.railwayAnalytics, 'card', activeRailwaySeg)
      : renderVisualBanner(state);

  const liveDemoActionHtml = canOpenLiveDemo
    ? `
      <a
        href="${esc(state.deploymentUrl)}"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-primary btn-sm"
      >
        <span>Live Demo</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M15 3h6v6"></path>
          <path d="M10 14 21 3"></path>
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
        </svg>
      </a>
    `
    : hasLiveDemo && isOffline
      ? `
        <button
          type="button"
          class="btn btn-sm project-demo-unavailable"
          disabled
          aria-disabled="true"
          title="Demo endpoint responded with HTTP ${esc(state.httpStatus || 404)}"
        >
          <span>Demo Currently Unavailable</span>
        </button>
      `
      : '';

  const sourceCodeHtml = config.sourceUrl
    ? `
      <a
        href="${esc(config.sourceUrl)}"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-secondary btn-sm"
      >
        Source Code
      </a>
    `
    : '';

  const refreshBtnHtml = config.syncEnabled
    ? `
      <button
        type="button"
        class="btn btn-secondary btn-sm project-refresh-btn${state.isRefreshing ? ' is-loading' : ''}"
        data-project-refresh="${esc(config.id)}"
        ${state.isRefreshing ? 'disabled aria-busy="true"' : ''}
        aria-label="Refresh ${esc(state.name)} status"
      >
        <svg class="project-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
          <path d="M21 3v6h-6"></path>
        </svg>
        <span>${state.isRefreshing ? 'Refreshing' : 'Refresh'}</span>
      </button>
    `
    : '';

  const syncNoticeHtml = state.syncNotice
    ? `<p class="project-sync-notice" role="status">${esc(state.syncNotice)}</p>`
    : '';

  const maxStackShown = 6;
  const shownStack = state.techStack.slice(0, maxStackShown);
  const extraCount = state.techStack.length - shownStack.length;

  return `
    <article
      class="project-shell"
      data-project-card="${esc(config.id)}"
      data-project-category="${esc(config.filterCategory)}"
      data-project-ownership="${esc(config.ownershipGroup)}"
    >
      <div class="project-inner">
        <div class="project-top-row">
          <div class="project-num-group">
            <span class="project-num-tag mono-tabular">Project ${esc(config.number)}</span>
            <span class="project-category">${esc(config.filterCategory)}</span>
          </div>
          <div class="project-badges-row">
            <span class="proj-badge ${ownershipClass}">${esc(config.ownershipLabel)}</span>
            <span class="proj-dev-status ${devStatusClass}">${esc(config.devStatus)}</span>
          </div>
        </div>

        ${previewHtml}

        <div class="project-head">
          <h3 class="project-title">${esc(state.name)}</h3>
          ${
            config.organization
              ? `<p class="project-org-line">Organization: <strong>${esc(config.organization)}</strong></p>`
              : ''
          }
          <p class="project-desc">${esc(config.shortDescription)}</p>
        </div>

        <div class="project-role-grid">
          <div class="project-role-item">
            <span class="project-role-label">My Role</span>
            <span class="project-role-val">${esc(config.role)}</span>
          </div>
          <div class="project-role-item">
            <span class="project-role-label">${esc(config.attributionLabel)}</span>
            <span class="project-role-val">${esc(config.developerName)}</span>
          </div>
        </div>

        <div class="project-tech-block">
          <p class="project-sub-label">Technology Stack</p>
          <div class="project-tech-list">
            ${shownStack.map((tech) => `<span class="project-tech-badge">${esc(tech)}</span>`).join('')}
            ${extraCount > 0 ? `<span class="project-tech-badge project-tech-badge--more">+${extraCount} more</span>` : ''}
          </div>
        </div>

        ${syncBarHtml}
        ${syncNoticeHtml}

        <div class="project-actions">
          <div class="project-actions-group">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-project-details="${esc(config.id)}"
            >
              View Details
            </button>
            ${
              config.excelDashboardUrl && config.excelDashboardUrl.startsWith('/assets/')
                ? `
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    data-open-railway-viewer="${esc(config.id)}"
                  >
                    View Excel Dashboard
                  </button>
                `
                : ''
            }
            ${liveDemoActionHtml}
            ${sourceCodeHtml}
            ${refreshBtnHtml}
          </div>
          ${
            state.deploymentUrl && canOpenLiveDemo
              ? `<span class="project-domain mono-tabular">${esc(getDomainLabel(state.deploymentUrl))}</span>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

function renderDetailsModalContent(
  state: ProjectRuntimeState,
  activeRailwaySeg: 'short' | 'medium' | 'long' | null
): string {
  const { config } = state;
  const ownershipClass = getOwnershipBadgeClass(config.ownershipGroup);
  const devStatusClass = getDevStatusClass(config.devStatus);

  const allShots: ProjectScreenshot[] =
    state.screenshots.length > 0
      ? state.screenshots
      : config.thumbnailUrl
        ? [
            {
              url: config.thumbnailUrl,
              alt: config.thumbnailAlt || `${state.name} preview`,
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

  const railwayHtml = config.railwayAnalytics
    ? `
      <div class="proj-detail-section">
        <h4 class="proj-detail-heading">Verified Results &amp; Interactive Analytics</h4>
        ${renderRailwayAnalyticsWidget(config.railwayAnalytics, 'modal', activeRailwaySeg)}
      </div>
    `
    : '';

  const featuresOrModulesHtml = config.moduleGroups
    ? `
      <div class="proj-detail-section">
        <h4 class="proj-detail-heading">Major Modules (${String(state.features.length).padStart(2, '0')} Total)</h4>
        <div class="proj-detail-module-groups">
          ${config.moduleGroups
            .map(
              (group) => `
                <div class="proj-module-group">
                  <div class="proj-module-group-head">
                    <span class="proj-module-pill proj-module-pill--${group.statusTag}">
                      ${group.statusTag === 'implemented' ? 'Implemented / Active' : 'Planned / Pending'}
                    </span>
                    <span class="proj-module-group-label">${esc(group.label)}</span>
                    <span class="mono-tabular proj-module-group-count">${group.modules.length}</span>
                  </div>
                  <ul class="proj-detail-features">
                    ${group.modules
                      .map(
                        (mod, idx) => `
                          <li>
                            <span class="module-num mono-tabular">${String(idx + 1).padStart(2, '0')}</span>
                            <div><strong>${esc(mod)}</strong></div>
                          </li>
                        `
                      )
                      .join('')}
                  </ul>
                </div>
              `
            )
            .join('')}
        </div>
      </div>
    `
    : `
      <div class="proj-detail-section">
        <h4 class="proj-detail-heading">Key Features (${String(state.features.length).padStart(2, '0')})</h4>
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
    `;

  const syncMetadataHtml = config.syncEnabled
    ? (() => {
        const availMeta = getAvailabilityMeta(
          state.availability === 'not_applicable' ? 'unable_to_verify' : state.availability
        );
        return `
          <div class="proj-detail-section">
            <h4 class="proj-detail-heading">Live Deployment &amp; Synchronization Status</h4>
            <dl class="proj-detail-dl">
              <div>
                <dt>Project URL</dt>
                <dd class="mono-tabular">${state.deploymentUrl ? esc(state.deploymentUrl) : 'Not published'}</dd>
              </div>
              <div>
                <dt>Availability</dt>
                <dd>
                  <span class="proj-status ${availMeta.cssClass}">
                    <span class="proj-status-dot" aria-hidden="true"></span>
                    <span>${esc(availMeta.label)}${state.httpStatus ? ` (HTTP ${esc(state.httpStatus)})` : ''}</span>
                  </span>
                </dd>
              </div>
              <div>
                <dt>Version</dt>
                <dd class="mono-tabular">${state.version ? esc(state.version) : 'Not published'}</dd>
              </div>
              <div>
                <dt>${state.lastUpdatedSource === 'deployment_header' ? 'Last Deployed' : 'Last Updated'}</dt>
                <dd class="mono-tabular">${state.lastUpdated ? esc(formatFullTimestamp(state.lastUpdated)) : 'Not published'}</dd>
              </div>
              <div>
                <dt>Metadata Source</dt>
                <dd>${state.metadataEndpoint ? `<span class="mono-tabular">${esc(state.metadataEndpoint)}</span>` : 'Live HTTP verification'}</dd>
              </div>
              <div>
                <dt>Last Checked</dt>
                <dd class="mono-tabular">${esc(formatFullTimestamp(state.lastSyncedAt))}</dd>
              </div>
            </dl>
          </div>
        `;
      })()
    : '';

  const challengesHtml =
    config.challengesAndSolutions && config.challengesAndSolutions.length > 0
      ? `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Challenges &amp; Solutions</h4>
          <ul class="proj-release-list">
            ${config.challengesAndSolutions
              .map(
                (item) => `
                  <li class="proj-release-item">
                    <p><strong>Challenge:</strong> ${esc(item.challenge)}</p>
                    <p style="margin-top:0.35rem;"><strong>Solution:</strong> ${esc(item.solution)}</p>
                  </li>
                `
              )
              .join('')}
          </ul>
        </div>
      `
      : '';

  const verifiedResultsListHtml =
    !config.railwayAnalytics && config.verifiedResults && config.verifiedResults.length > 0
      ? `
        <div class="proj-detail-section">
          <h4 class="proj-detail-heading">Verified Results &amp; Achievements</h4>
          <dl class="proj-detail-dl">
            ${config.verifiedResults
              .map(
                (item) => `
                  <div>
                    <dt>${esc(item.label)}</dt>
                    <dd class="mono-tabular">${esc(item.value)}</dd>
                  </div>
                `
              )
              .join('')}
          </dl>
        </div>
      `
      : '';

  const linksHtml = (() => {
    const items: string[] = [];
    if (state.deploymentUrl && state.availability !== 'offline') {
      items.push(`
        <a href="${esc(state.deploymentUrl)}" target="_blank" rel="noopener noreferrer" class="inline-link mono-tabular">
          Live Demo: ${esc(state.deploymentUrl)}
        </a>
      `);
    } else if (state.deploymentUrl && state.availability === 'offline') {
      items.push(`
        <span class="proj-detail-empty">Live demo URL (${esc(state.deploymentUrl)}) is currently unavailable (HTTP ${esc(state.httpStatus || 404)}).</span>
      `);
    }
    if (config.sourceUrl) {
      items.push(`
        <a href="${esc(config.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-link mono-tabular">
          Source Code: ${esc(config.sourceUrl)}
        </a>
      `);
    }
    if (items.length === 0) {
      items.push('<span class="proj-detail-empty">No public demo or source repository link has been published yet.</span>');
    }
    return `
      <div class="proj-detail-section">
        <h4 class="proj-detail-heading">Available Project Links</h4>
        <div class="proj-detail-links">${items.join('')}</div>
      </div>
    `;
  })();

  const disclaimerHtml = config.disclaimer
    ? `<div class="proj-detail-notice" role="note">${esc(config.disclaimer)}</div>`
    : '';

  return `
    <div class="proj-detail-top">
      <div class="proj-detail-badges">
        <span class="project-num-tag mono-tabular">Project ${esc(config.number)}</span>
        <span class="proj-detail-meta-text">${esc(config.filterCategory)}</span>
        <span class="proj-badge ${ownershipClass}">${esc(config.ownershipLabel)}</span>
        <span class="proj-dev-status ${devStatusClass}">${esc(config.devStatus)}</span>
      </div>
      <p class="proj-detail-desc">${esc(state.description)}</p>
      ${disclaimerHtml}
    </div>

    ${shotsHtml}

    <div class="proj-detail-section">
      <h4 class="proj-detail-heading">Project Context &amp; Role</h4>
      <dl class="proj-detail-dl">
        <div>
          <dt>My Role</dt>
          <dd>${esc(config.role)}</dd>
        </div>
        <div>
          <dt>${esc(config.attributionLabel)}</dt>
          <dd>${esc(config.developerName)}</dd>
        </div>
        ${
          config.organization
            ? `
              <div>
                <dt>Organization</dt>
                <dd>${esc(config.organization)}</dd>
              </div>
            `
            : ''
        }
        <div>
          <dt>Development Status</dt>
          <dd>${esc(config.devStatus)}</dd>
        </div>
        <div>
          <dt>Problem Statement</dt>
          <dd>${esc(config.problemStatement)}</dd>
        </div>
        <div>
          <dt>Project Goal</dt>
          <dd>${esc(state.projectGoal)}</dd>
        </div>
      </dl>
    </div>

    <div class="proj-detail-section">
      <h4 class="proj-detail-heading">My Contributions</h4>
      <ul class="proj-detail-contributions">
        ${config.contributions.map((c) => `<li>${esc(c)}</li>`).join('')}
      </ul>
    </div>

    ${railwayHtml}
    ${verifiedResultsListHtml}
    ${featuresOrModulesHtml}

    <div class="proj-detail-section">
      <h4 class="proj-detail-heading">Technology Stack</h4>
      <div class="project-tech-list">
        ${state.techStack.map((tech) => `<span class="project-tech-badge">${esc(tech)}</span>`).join('')}
      </div>
    </div>

    ${challengesHtml}
    ${syncMetadataHtml}
    ${linksHtml}
  `;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]:not([tabindex="-1"])',
    'button:not([disabled]):not([tabindex="-1"])',
    'input:not([disabled]):not([tabindex="-1"])',
    'select:not([disabled]):not([tabindex="-1"])',
    'textarea:not([disabled]):not([tabindex="-1"])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hidden && el.offsetParent !== null
  );
}

export function initProjectsSync(onDomUpdated?: (scope: HTMLElement) => void): void {
  const mount = document.getElementById('projects-app');
  if (!mount) return;

  const modal = document.getElementById('project-details-modal');
  const modalPanel = modal?.querySelector('.modal-panel') as HTMLElement | null;
  const modalTitle = document.getElementById('project-details-title');
  const modalBody = document.getElementById('project-details-body');
  const modalLiveLink = document.getElementById('project-details-live') as HTMLAnchorElement | null;
  const modalUnavailableBtn = document.getElementById(
    'project-details-unavailable'
  ) as HTMLButtonElement | null;
  const modalRefreshBtn = document.getElementById(
    'project-details-refresh'
  ) as HTMLButtonElement | null;
  const modalDashboardBtn = document.getElementById(
    'project-details-dashboard'
  ) as HTMLButtonElement | null;
  const viewerModal = document.getElementById('railway-viewer-modal');
  const viewerPanel = document.getElementById('railway-viewer-panel');
  const viewerTitle = document.getElementById('railway-viewer-title');
  const viewerIframe = document.getElementById('railway-viewer-iframe') as HTMLIFrameElement | null;
  const viewerFullscreenBtn = document.getElementById(
    'railway-viewer-fullscreen'
  ) as HTMLButtonElement | null;

  let activeFilter: FilterValue = 'all';
  let activeModalProjectId: PortfolioProjectId | null = null;
  let lastTriggerEl: HTMLElement | null = null;
  let lastViewerTriggerEl: HTMLElement | null = null;
  let lastGlobalSyncAt = 0;
  let cardRailwaySeg: 'short' | 'medium' | 'long' | null = null;
  let modalRailwaySeg: 'short' | 'medium' | 'long' | null = null;
  const inFlightSyncIds = new Set<ApprovedProjectId>();

  const cachedStore = readCacheStore();
  const stateMap = new Map<PortfolioProjectId, ProjectRuntimeState>();

  for (const config of PORTFOLIO_PROJECTS) {
    if (config.syncEnabled && isApprovedSyncId(config.id)) {
      const cached = cachedStore[config.id];
      stateMap.set(
        config.id,
        buildStateFromConfig(config, cached?.metadata || null, {
          availability: 'checking',
          httpStatus: null,
          metadataSource: cached?.metadataSource || 'baseline',
          metadataEndpoint: cached?.metadataEndpoint || null,
          deploymentLastModified: cached?.deploymentLastModified || null,
          deploymentUrl: cached?.deploymentUrl,
          lastSyncedAt: cached?.lastSyncedAt || null,
          isRefreshing: true,
          syncNotice: null,
        })
      );
    } else {
      stateMap.set(config.id, buildStateFromConfig(config));
    }
  }

  function renderStatsHtml(): string {
    const total = PORTFOLIO_PROJECTS.length;
    const personal = PORTFOLIO_PROJECTS.filter((p) => p.ownershipGroup === 'personal').length;
    const internship = PORTFOLIO_PROJECTS.filter((p) => p.ownershipGroup === 'internship').length;
    const academic = PORTFOLIO_PROJECTS.filter((p) => p.ownershipGroup === 'academic').length;

    const stats = [
      { value: total, label: 'Featured Projects' },
      { value: personal, label: 'Personal Project' },
      { value: internship, label: 'Internship Projects' },
      { value: academic, label: 'Academic Initiative' },
    ];

    return `
      <div class="projects-stats-row" aria-label="Project portfolio summary">
        ${stats
          .map(
            (s) => `
              <div class="proj-stat-card">
                <span class="proj-stat-val mono-tabular">${esc(s.value)}</span>
                <span class="proj-stat-label">${esc(s.label)}</span>
              </div>
            `
          )
          .join('')}
      </div>
    `;
  }

  function renderFiltersHtml(): string {
    const filters: { value: FilterValue; label: string; count: number }[] = [
      { value: 'all', label: 'All Projects', count: PORTFOLIO_PROJECTS.length },
      ...PROJECT_FILTER_CATEGORIES.map((cat) => ({
        value: cat,
        label: cat,
        count: PORTFOLIO_PROJECTS.filter((p) => p.filterCategory === cat).length,
      })),
    ];

    return `
      <div class="projects-filter-bar" role="group" aria-label="Filter projects by category">
        ${filters
          .map((f) => {
            const isActive = activeFilter === f.value;
            return `
              <button
                type="button"
                class="proj-filter-btn${isActive ? ' is-active' : ''}"
                data-project-filter="${esc(f.value)}"
                aria-pressed="${isActive ? 'true' : 'false'}"
              >
                <span>${esc(f.label)}</span>
                <span class="proj-filter-count mono-tabular">(${esc(f.count)})</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderAll(): void {
    const syncedStates = SYNC_ENABLED_IDS.map((id) => stateMap.get(id)!);
    const anyRefreshing = syncedStates.some((s) => s.isRefreshing);
    const latestSync =
      syncedStates
        .map((s) => s.lastSyncedAt)
        .filter((v): v is string => Boolean(v))
        .sort()
        .pop() || null;

    const visibleProjects = PORTFOLIO_PROJECTS.filter(
      (p) => activeFilter === 'all' || p.filterCategory === activeFilter
    );

    mount!.innerHTML = `
      ${renderStatsHtml()}

      <div class="projects-controls-bar">
        ${renderFiltersHtml()}

        <div class="projects-sync-inline">
          <span class="projects-sync-dot${anyRefreshing ? ' is-busy' : ''}" aria-hidden="true"></span>
          <span class="projects-sync-label">
            ${
              anyRefreshing
                ? 'Checking live demos...'
                : latestSync
                  ? `Synced <span class="mono-tabular">${esc(formatSyncTime(latestSync))}</span>`
                  : 'Live demo sync active'
            }
          </span>
          <button
            type="button"
            class="btn btn-secondary btn-xs project-refresh-btn${anyRefreshing ? ' is-loading' : ''}"
            data-project-refresh="all"
            ${anyRefreshing ? 'disabled aria-busy="true"' : ''}
            aria-label="Sync live status for deployed projects"
          >
            <svg class="project-refresh-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
              <path d="M21 3v6h-6"></path>
            </svg>
            <span>${anyRefreshing ? 'Syncing' : 'Sync Live'}</span>
          </button>
        </div>
      </div>

      <div class="projects-grid">
        ${visibleProjects
          .map((config) => renderCardHtml(stateMap.get(config.id)!, cardRailwaySeg))
          .join('')}
      </div>
    `;

    if (onDomUpdated) {
      onDomUpdated(mount!);
    }

    if (activeModalProjectId && modal?.classList.contains('open')) {
      renderModal(activeModalProjectId);
    }
  }

  function renderModal(projectId: PortfolioProjectId): void {
    const state = stateMap.get(projectId);
    if (!state || !modalTitle || !modalBody) return;

    modalTitle.textContent = state.name;
    modalBody.innerHTML = renderDetailsModalContent(state, modalRailwaySeg);

    const hasUrl = Boolean(state.deploymentUrl);
    const isOffline = state.availability === 'offline';

    if (modalLiveLink) {
      if (hasUrl && !isOffline) {
        modalLiveLink.href = state.deploymentUrl!;
        modalLiveLink.hidden = false;
      } else {
        modalLiveLink.hidden = true;
      }
    }

    if (modalUnavailableBtn) {
      modalUnavailableBtn.hidden = !(hasUrl && isOffline);
    }

    if (modalRefreshBtn) {
      modalRefreshBtn.hidden = !state.config.syncEnabled;
      modalRefreshBtn.disabled = state.isRefreshing;
      modalRefreshBtn.textContent = state.isRefreshing ? 'Refreshing...' : 'Refresh Status';
      modalRefreshBtn.setAttribute('data-modal-project-id', state.config.id);
    }

    if (modalDashboardBtn) {
      const hasDashboard =
        Boolean(state.config.excelDashboardUrl) &&
        state.config.excelDashboardUrl!.startsWith('/assets/');
      modalDashboardBtn.hidden = !hasDashboard;
      if (hasDashboard) {
        modalDashboardBtn.setAttribute('data-open-railway-viewer', state.config.id);
      } else {
        modalDashboardBtn.removeAttribute('data-open-railway-viewer');
      }
    }
  }

  let viewerFullscreenWanted = false;
  let viewerNativeFullscreenEntered = false;

  function isViewerFullscreen(): boolean {
    if (!viewerPanel) return false;
    return (
      viewerFullscreenWanted ||
      document.fullscreenElement === viewerPanel ||
      viewerPanel.classList.contains('is-fullscreen')
    );
  }

  function syncViewerFullscreenUi(): void {
    if (!viewerFullscreenBtn) return;
    const active = isViewerFullscreen();
    viewerFullscreenBtn.textContent = active ? 'Exit Fullscreen' : 'Fullscreen';
    viewerFullscreenBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }

  async function enterViewerFullscreen(): Promise<void> {
    if (!viewerPanel || !viewerModal?.classList.contains('open')) return;
    viewerFullscreenWanted = true;
    viewerPanel.classList.add('is-fullscreen');
    syncViewerFullscreenUi();
    if (typeof viewerPanel.requestFullscreen === 'function' && document.fullscreenEnabled) {
      try {
        await viewerPanel.requestFullscreen();
        if (!viewerFullscreenWanted || !viewerModal.classList.contains('open')) {
          viewerPanel.classList.remove('is-fullscreen');
          if (document.fullscreenElement === viewerPanel) {
            await document.exitFullscreen().catch(() => {});
          }
          syncViewerFullscreenUi();
          return;
        }
        if (document.fullscreenElement === viewerPanel) {
          viewerNativeFullscreenEntered = true;
        }
      } catch {
        // CSS .is-fullscreen fallback remains active when native fullscreen is blocked
      }
    }
    syncViewerFullscreenUi();
  }

  async function exitViewerFullscreen(): Promise<void> {
    if (!viewerPanel) return;
    viewerFullscreenWanted = false;
    viewerNativeFullscreenEntered = false;
    viewerPanel.classList.remove('is-fullscreen');
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore exit errors if fullscreen was already released
      }
    }
    syncViewerFullscreenUi();
  }

  function openRailwayViewer(projectId: PortfolioProjectId, trigger?: HTMLElement | null): void {
    if (!viewerModal || !viewerIframe) return;
    const state = stateMap.get(projectId);
    const dashboardUrl = state?.config.excelDashboardUrl;
    if (!dashboardUrl || !dashboardUrl.startsWith('/assets/')) return;

    lastViewerTriggerEl = trigger || null;
    if (viewerTitle) {
      viewerTitle.textContent = 'Indian Railway Data Analytics — Excel Dashboard';
    }
    if (viewerIframe.getAttribute('src') !== dashboardUrl) {
      viewerIframe.setAttribute('src', dashboardUrl);
    }
    viewerModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    syncViewerFullscreenUi();

    const closeBtn = viewerModal.querySelector('[data-close-railway-viewer]') as HTMLElement | null;
    if (closeBtn) closeBtn.focus();
  }

  function closeRailwayViewer(): void {
    if (!viewerModal || !viewerModal.classList.contains('open')) return;
    if (isViewerFullscreen()) {
      void exitViewerFullscreen();
    }
    viewerModal.classList.remove('open');
    if (viewerIframe) {
      viewerIframe.removeAttribute('src');
    }
    if (!modal?.classList.contains('open')) {
      document.body.style.overflow = '';
      document.body.classList.remove('modal-open');
    }
    if (lastViewerTriggerEl && typeof lastViewerTriggerEl.focus === 'function') {
      lastViewerTriggerEl.focus();
    }
    lastViewerTriggerEl = null;
    syncViewerFullscreenUi();
  }

  function openDetailsModal(projectId: PortfolioProjectId, trigger?: HTMLElement | null): void {
    if (!modal) return;
    activeModalProjectId = projectId;
    modalRailwaySeg = null;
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
    if (!viewerModal?.classList.contains('open')) {
      document.body.style.overflow = '';
      document.body.classList.remove('modal-open');
    }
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
        deploymentUrl: item.deploymentUrl || prev.deploymentUrl || prev.config.deploymentUrl || '',
      });
    }

    let notice: string | null = null;
    if (item.availability === 'unable_to_verify') {
      notice = 'Unable to verify live demo availability right now.';
    } else if (item.availability === 'offline') {
      notice = item.error
        ? `Live demo currently unavailable (${item.error})`
        : 'Live demo currently unavailable.';
    }

    stateMap.set(
      item.projectId,
      buildStateFromConfig(prev.config, effectiveMetadata, {
        availability: item.availability,
        httpStatus: item.httpStatus,
        metadataSource: effectiveSource,
        metadataEndpoint: effectiveEndpoint,
        deploymentLastModified: effectiveLastMod,
        deploymentUrl: item.deploymentUrl,
        lastSyncedAt: syncedAt,
        isRefreshing: false,
        syncNotice: notice,
      })
    );
  }

  function applySyncFailure(projectIds: ApprovedProjectId[]): void {
    for (const id of projectIds) {
      const prev = stateMap.get(id);
      if (!prev) continue;
      stateMap.set(id, {
        ...prev,
        availability: 'unable_to_verify',
        isRefreshing: false,
        syncNotice: 'Unable to reach live status check right now.',
      });
    }
  }

  async function syncProjects(target: ApprovedProjectId | 'all', force = false): Promise<void> {
    const requestedIds: ApprovedProjectId[] = target === 'all' ? SYNC_ENABLED_IDS : [target];
    const ids = requestedIds.filter((id) => !inFlightSyncIds.has(id));
    if (ids.length === 0) return;

    const effectiveTarget: ApprovedProjectId | 'all' = ids.length === SYNC_ENABLED_IDS.length ? 'all' : ids[0];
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

  function handleRailwayToggle(target: HTMLElement): boolean {
    const segBtn = target.closest('[data-rw-seg]') as HTMLElement | null;
    if (!segBtn) return false;
    const seg = segBtn.getAttribute('data-rw-seg');
    const scope = segBtn.getAttribute('data-rw-scope');
    if (seg !== 'short' && seg !== 'medium' && seg !== 'long') return false;

    if (scope === 'modal' && activeModalProjectId) {
      modalRailwaySeg = modalRailwaySeg === seg ? null : seg;
      renderModal(activeModalProjectId);
      return true;
    }

    if (scope === 'card') {
      cardRailwaySeg = cardRailwaySeg === seg ? null : seg;
      renderAll();
      return true;
    }

    return false;
  }

  // Event delegation on #projects-app
  mount.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (handleRailwayToggle(target)) return;

    const filterBtn = target.closest('[data-project-filter]') as HTMLElement | null;
    if (filterBtn) {
      const value = filterBtn.getAttribute('data-project-filter') as FilterValue | null;
      if (value === 'all' || PROJECT_FILTER_CATEGORIES.includes(value as ProjectFilterCategory)) {
        activeFilter = value!;
        renderAll();
      }
      return;
    }

    const refreshBtn = target.closest('[data-project-refresh]') as HTMLElement | null;
    if (refreshBtn) {
      const id = refreshBtn.getAttribute('data-project-refresh');
      if (id === 'all' || isApprovedSyncId(id)) {
        void syncProjects(id, true);
      }
      return;
    }

    const viewerBtn = target.closest('[data-open-railway-viewer]') as HTMLElement | null;
    if (viewerBtn) {
      const id = viewerBtn.getAttribute('data-open-railway-viewer');
      if (isPortfolioProjectId(id)) {
        openRailwayViewer(id, viewerBtn);
      }
      return;
    }

    const detailsBtn = target.closest('[data-project-details]') as HTMLElement | null;
    if (detailsBtn) {
      const id = detailsBtn.getAttribute('data-project-details');
      if (isPortfolioProjectId(id)) {
        openDetailsModal(id, detailsBtn);
      }
    }
  });

  mount.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.matches('circle[data-rw-seg]')) {
      event.preventDefault();
      handleRailwayToggle(target);
    }
  });

  // Modal controls & focus trap
  if (modal) {
    modal.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (handleRailwayToggle(target)) return;
      const viewerBtn = target.closest('[data-open-railway-viewer]') as HTMLElement | null;
      if (viewerBtn) {
        const id = viewerBtn.getAttribute('data-open-railway-viewer');
        if (isPortfolioProjectId(id)) {
          openRailwayViewer(id, viewerBtn);
        }
        return;
      }
      if (target === modal || target.closest('[data-close-project-modal]')) {
        closeDetailsModal();
      }
    });

    modal.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && (event.target as HTMLElement)?.matches('circle[data-rw-seg]')) {
        event.preventDefault();
        handleRailwayToggle(event.target as HTMLElement);
        return;
      }

      if (event.key === 'Tab' && modal.classList.contains('open') && !viewerModal?.classList.contains('open') && modalPanel) {
        const focusable = getFocusableElements(modalPanel);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  if (modalRefreshBtn) {
    modalRefreshBtn.addEventListener('click', () => {
      if (activeModalProjectId && isApprovedSyncId(activeModalProjectId)) {
        void syncProjects(activeModalProjectId, true);
      }
    });
  }

  if (viewerModal) {
    viewerModal.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target === viewerModal || target.closest('[data-close-railway-viewer]')) {
        closeRailwayViewer();
      }
    });

    viewerModal.addEventListener('keydown', (event) => {
      if (event.key === 'Tab' && viewerModal.classList.contains('open') && viewerPanel) {
        const focusable = getFocusableElements(viewerPanel);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  if (viewerFullscreenBtn) {
    viewerFullscreenBtn.addEventListener('click', () => {
      if (isViewerFullscreen()) {
        void exitViewerFullscreen();
      } else {
        void enterViewerFullscreen();
      }
    });
  }

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === viewerPanel) {
      if (!viewerFullscreenWanted || !viewerModal?.classList.contains('open')) {
        viewerNativeFullscreenEntered = false;
        viewerPanel?.classList.remove('is-fullscreen');
        if (typeof document.exitFullscreen === 'function') {
          void document.exitFullscreen().catch(() => {});
        }
        syncViewerFullscreenUi();
        return;
      }
      viewerNativeFullscreenEntered = true;
    } else if (viewerNativeFullscreenEntered) {
      viewerNativeFullscreenEntered = false;
      viewerFullscreenWanted = false;
      viewerPanel?.classList.remove('is-fullscreen');
    }
    if (viewerModal?.classList.contains('open')) {
      syncViewerFullscreenUi();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (viewerModal?.classList.contains('open')) {
      event.preventDefault();
      event.stopPropagation();
      if (isViewerFullscreen()) {
        void exitViewerFullscreen();
      } else {
        closeRailwayViewer();
      }
      return;
    }
    if (modal?.classList.contains('open')) {
      closeDetailsModal();
    }
  });

  // 1. Initial render & live sync for deployed projects only
  renderAll();
  void syncProjects('all', false);

  // 2. Automatic 5-minute refresh while tab is visible
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void syncProjects('all', false);
    }
  }, AUTO_REFRESH_INTERVAL_MS);

  // 3. Debounced refresh when returning to tab
  const handleTabReturn = () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastGlobalSyncAt < FOCUS_REFRESH_COOLDOWN_MS) return;
    void syncProjects('all', false);
  };

  document.addEventListener('visibilitychange', handleTabReturn);
  window.addEventListener('focus', handleTabReturn);
}
