import {
  APPROVED_PROJECT_IDS,
  APPROVED_PROJECT_TARGETS,
  type ApprovedProjectTarget,
} from '../../../shared/constants/projects.js';
import type {
  ApprovedProjectId,
  ProjectAvailabilityStatus,
  ProjectSyncResult,
  ValidatedFeatureItem,
  ValidatedProjectMetadata,
  ValidatedReleaseNote,
  ValidatedScreenshot,
} from '../../../shared/types/api.js';
import {
  cleanText,
  parseIsoTimestamp,
  readBoundedText,
  validateApprovedUrl,
} from '../utils/http.js';

const FETCH_TIMEOUT_MS = 5000;
const MAX_METADATA_BYTES = 65536;
const SOFT_CACHE_MS = 15_000;
const FORCE_COOLDOWN_MS = 4_000;

interface ServerCacheEntry {
  result: ProjectSyncResult;
  fetchedAtMs: number;
}

const serverCache = new Map<ApprovedProjectId, ServerCacheEntry>();
const inFlightRequests = new Map<ApprovedProjectId, Promise<ProjectSyncResult>>();

function validateMetadataPayload(
  raw: unknown,
  target: ApprovedProjectTarget
): ValidatedProjectMetadata | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const name = cleanText(obj.name ?? obj.title, 120);
  const subtitle = cleanText(obj.subtitle, 160);
  const category = cleanText(obj.category, 140);
  const description = cleanText(obj.description, 800);
  const projectGoal = cleanText(obj.projectGoal ?? obj.goal, 400);
  const version = cleanText(obj.version, 40);
  const lastUpdated = parseIsoTimestamp(obj.lastUpdated ?? obj.updatedAt);
  const reportedStatus = cleanText(obj.status, 40);

  const deploymentUrl = validateApprovedUrl(
    obj.deploymentUrl ?? obj.liveUrl ?? obj.url,
    target.host,
    target.origin
  );

  let features: ValidatedFeatureItem[] | undefined;
  if (Array.isArray(obj.features)) {
    const parsedFeatures: ValidatedFeatureItem[] = [];
    for (const item of obj.features.slice(0, 16)) {
      if (typeof item === 'string') {
        const title = cleanText(item, 140);
        if (title) parsedFeatures.push({ title });
      } else if (item && typeof item === 'object' && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        const title = cleanText(rec.title ?? rec.name, 140);
        const desc = cleanText(rec.description ?? rec.summary, 280);
        if (title) {
          parsedFeatures.push(desc ? { title, description: desc } : { title });
        }
      }
    }
    if (parsedFeatures.length > 0) features = parsedFeatures;
  }

  let techStack: string[] | undefined;
  const rawStack = obj.techStack ?? obj.technologies ?? obj.stack;
  if (Array.isArray(rawStack)) {
    const dedup = new Set<string>();
    for (const item of rawStack.slice(0, 18)) {
      const label = cleanText(item, 48);
      if (label) dedup.add(label);
    }
    if (dedup.size > 0) techStack = Array.from(dedup);
  }

  let releaseNotes: ValidatedReleaseNote[] | undefined;
  if (Array.isArray(obj.releaseNotes ?? obj.changelog)) {
    const rawNotes = (obj.releaseNotes ?? obj.changelog) as unknown[];
    const parsedNotes: ValidatedReleaseNote[] = [];
    for (const item of rawNotes.slice(0, 8)) {
      if (typeof item === 'string') {
        const summary = cleanText(item, 320);
        if (summary) parsedNotes.push({ summary });
      } else if (item && typeof item === 'object' && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        const summary = cleanText(rec.summary ?? rec.notes ?? rec.description, 320);
        if (summary) {
          const noteVersion = cleanText(rec.version, 40);
          const noteDate = parseIsoTimestamp(rec.date) || cleanText(rec.date, 40);
          parsedNotes.push({
            ...(noteVersion ? { version: noteVersion } : {}),
            ...(noteDate ? { date: noteDate } : {}),
            summary,
          });
        }
      }
    }
    if (parsedNotes.length > 0) releaseNotes = parsedNotes;
  }

  let screenshots: ValidatedScreenshot[] | undefined;
  if (Array.isArray(obj.screenshots)) {
    const parsedShots: ValidatedScreenshot[] = [];
    for (const item of obj.screenshots.slice(0, 6)) {
      if (typeof item === 'string') {
        const url = validateApprovedUrl(item, target.host, target.origin);
        if (url) {
          parsedShots.push({ url, alt: `${name || target.id} screenshot` });
        }
      } else if (item && typeof item === 'object' && !Array.isArray(item)) {
        const rec = item as Record<string, unknown>;
        const url = validateApprovedUrl(rec.url ?? rec.src, target.host, target.origin);
        if (url) {
          const alt = cleanText(rec.alt ?? rec.caption, 160) || `${name || target.id} screenshot`;
          const caption = cleanText(rec.caption, 200);
          parsedShots.push(caption ? { url, alt, caption } : { url, alt });
        }
      }
    }
    if (parsedShots.length > 0) screenshots = parsedShots;
  }

  const hasMeaningfulField = Boolean(
    name ||
      description ||
      (features && features.length > 0) ||
      (techStack && techStack.length > 0) ||
      version ||
      lastUpdated ||
      (releaseNotes && releaseNotes.length > 0) ||
      (screenshots && screenshots.length > 0)
  );
  if (!hasMeaningfulField) return null;

  return {
    ...(name ? { name } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(category ? { category } : {}),
    ...(description ? { description } : {}),
    ...(projectGoal ? { projectGoal } : {}),
    ...(features ? { features } : {}),
    ...(techStack ? { techStack } : {}),
    ...(version ? { version } : {}),
    ...(lastUpdated ? { lastUpdated } : {}),
    ...(releaseNotes ? { releaseNotes } : {}),
    ...(screenshots ? { screenshots } : {}),
    ...(deploymentUrl ? { deploymentUrl } : {}),
    ...(reportedStatus ? { reportedStatus } : {}),
  };
}

async function safeFetchApproved(
  url: string,
  target: ApprovedProjectTarget,
  method: 'GET' | 'HEAD',
  accept: string
): Promise<Response> {
  let currentUrl = url;
  for (let hop = 0; hop < 3; hop += 1) {
    const validated = validateApprovedUrl(currentUrl, target.host, target.origin);
    if (!validated) {
      throw new Error('Blocked unapproved target URL.');
    }

    const response = await fetch(validated, {
      method,
      redirect: 'manual',
      headers: {
        Accept: accept,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        'User-Agent': 'GGH-Portfolio-ProjectSync/2.0',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return response;
      const nextUrl = new URL(location, validated).toString();
      if (!validateApprovedUrl(nextUrl, target.host, target.origin)) {
        throw new Error('Blocked redirect outside approved project domain.');
      }
      currentUrl = nextUrl;
      continue;
    }

    return response;
  }

  throw new Error('Too many redirects while contacting project deployment.');
}

function classifyNetworkFailure(error: unknown): {
  availability: ProjectAvailabilityStatus;
  reason: string;
} {
  const err = error as { name?: string; message?: string; cause?: { code?: string } };
  const name = err?.name || '';
  const code = err?.cause?.code || '';

  if (name === 'TimeoutError' || name === 'AbortError') {
    return {
      availability: 'unable_to_verify',
      reason: 'Request timed out while checking live deployment.',
    };
  }

  if (code === 'ENOTFOUND' || code === 'ECONNREFUSED' || code === 'EHOSTUNREACH') {
    return {
      availability: 'offline',
      reason: 'Deployment host is unreachable.',
    };
  }

  return {
    availability: 'unable_to_verify',
    reason: 'Unable to verify live deployment status right now.',
  };
}

async function performLiveSync(target: ApprovedProjectTarget): Promise<ProjectSyncResult> {
  const checkedAt = new Date().toISOString();
  const cacheBuster = Date.now().toString(36);

  let metadata: ValidatedProjectMetadata | null = null;
  let metadataEndpoint: string | null = null;

  for (const relPath of target.metadataPaths) {
    try {
      const candidateUrl = `${target.origin}${relPath}?_sync=${cacheBuster}`;
      const res = await safeFetchApproved(candidateUrl, target, 'GET', 'application/json');
      if (!res.ok) continue;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json') && !contentType.includes('+json')) {
        continue;
      }

      const rawText = await readBoundedText(res, MAX_METADATA_BYTES);
      if (!rawText) continue;

      const trimmed = rawText.trim();
      if (!trimmed.startsWith('{')) continue;

      const parsedJson = JSON.parse(trimmed) as unknown;
      const validated = validateMetadataPayload(parsedJson, target);
      if (validated) {
        metadata = validated;
        metadataEndpoint = `${target.origin}${relPath}`;
        break;
      }
    } catch {
      // Continue to fallback metadata path or root probe
    }
  }

  let availability: ProjectAvailabilityStatus = 'unable_to_verify';
  let httpStatus: number | null = null;
  let deploymentLastModified: string | null = null;
  let errorMessage: string | undefined;

  try {
    const probeUrl = `${target.origin}/?_probe=${cacheBuster}`;
    let res = await safeFetchApproved(probeUrl, target, 'HEAD', 'text/html,*/*;q=0.8');
    if (res.status === 405 || res.status === 501) {
      res = await safeFetchApproved(probeUrl, target, 'GET', 'text/html,*/*;q=0.8');
    }

    httpStatus = res.status;
    const rawLastMod = res.headers.get('last-modified');
    if (rawLastMod) {
      const isoMod = parseIsoTimestamp(rawLastMod);
      if (isoMod) deploymentLastModified = isoMod;
    }

    if (res.status >= 200 && res.status < 400) {
      availability = 'online';
    } else if (res.status === 404 || res.status >= 500) {
      availability = 'offline';
      errorMessage = `Deployment responded with HTTP ${res.status}.`;
    } else {
      availability = 'unable_to_verify';
      errorMessage = `Deployment returned HTTP ${res.status}.`;
    }
  } catch (err) {
    if (metadata) {
      availability = 'online';
    } else {
      const classified = classifyNetworkFailure(err);
      availability = classified.availability;
      errorMessage = classified.reason;
    }
  }

  return {
    projectId: target.id,
    deploymentUrl: metadata?.deploymentUrl || target.deploymentUrl,
    availability,
    httpStatus,
    checkedAt,
    metadataSource: metadata ? 'live_metadata' : 'deployment_only',
    metadataEndpoint,
    deploymentLastModified,
    metadata,
    ...(errorMessage ? { error: errorMessage } : {}),
  };
}

export async function syncProjectById(
  projectId: ApprovedProjectId,
  force = false
): Promise<ProjectSyncResult> {
  const now = Date.now();
  const cached = serverCache.get(projectId);
  if (cached) {
    const age = now - cached.fetchedAtMs;
    if (!force && age < SOFT_CACHE_MS) {
      return cached.result;
    }
    if (force && age < FORCE_COOLDOWN_MS) {
      return cached.result;
    }
  }

  const existingPromise = inFlightRequests.get(projectId);
  if (existingPromise) {
    return existingPromise;
  }

  const target = APPROVED_PROJECT_TARGETS[projectId];
  const promise = performLiveSync(target)
    .then((result) => {
      serverCache.set(projectId, { result, fetchedAtMs: Date.now() });
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(projectId);
    });

  inFlightRequests.set(projectId, promise);
  return promise;
}

export async function syncAllProjects(force = false): Promise<ProjectSyncResult[]> {
  return Promise.all(APPROVED_PROJECT_IDS.map((id) => syncProjectById(id, force)));
}
