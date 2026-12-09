interface VercelRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export type ApprovedProjectId = 'jobhub-pro' | 'healthlead-ai';
export type ProjectAvailabilityStatus = 'online' | 'offline' | 'checking' | 'unable_to_verify';

export interface ValidatedFeatureItem {
  title: string;
  description?: string;
}

export interface ValidatedReleaseNote {
  version?: string;
  date?: string;
  summary: string;
}

export interface ValidatedScreenshot {
  url: string;
  alt: string;
  caption?: string;
}

export interface ValidatedProjectMetadata {
  name?: string;
  subtitle?: string;
  category?: string;
  description?: string;
  projectGoal?: string;
  features?: ValidatedFeatureItem[];
  techStack?: string[];
  version?: string;
  lastUpdated?: string;
  releaseNotes?: ValidatedReleaseNote[];
  screenshots?: ValidatedScreenshot[];
  deploymentUrl?: string;
  reportedStatus?: string;
}

export interface ProjectSyncResult {
  projectId: ApprovedProjectId;
  deploymentUrl: string;
  availability: ProjectAvailabilityStatus;
  httpStatus: number | null;
  checkedAt: string;
  metadataSource: 'live_metadata' | 'deployment_only';
  metadataEndpoint: string | null;
  deploymentLastModified: string | null;
  metadata: ValidatedProjectMetadata | null;
  error?: string;
}

interface ApprovedProjectTarget {
  id: ApprovedProjectId;
  host: string;
  origin: string;
  deploymentUrl: string;
  metadataPaths: readonly string[];
}

const APPROVED_TARGETS: Record<ApprovedProjectId, ApprovedProjectTarget> = {
  'jobhub-pro': {
    id: 'jobhub-pro',
    host: 'jobhub-pro.ai.studio',
    origin: 'https://jobhub-pro.ai.studio',
    deploymentUrl: 'https://jobhub-pro.ai.studio/',
    metadataPaths: ['/api/project-info', '/project-info.json'],
  },
  'healthlead-ai': {
    id: 'healthlead-ai',
    host: 'healthlead-ai.ai.studio',
    origin: 'https://healthlead-ai.ai.studio',
    deploymentUrl: 'https://healthlead-ai.ai.studio/',
    metadataPaths: ['/api/project-info', '/project-info.json'],
  },
};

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

export function isApprovedProjectId(value: string): value is ApprovedProjectId {
  return value === 'jobhub-pro' || value === 'healthlead-ai';
}

function cleanText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!cleaned) return undefined;
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

function parseIsoTimestamp(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return undefined;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return undefined;
  return new Date(parsed).toISOString();
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]'
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function validateApprovedUrl(raw: unknown, allowedHost: string, origin: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return undefined;

  try {
    const parsed = trimmed.startsWith('/')
      ? new URL(trimmed, origin)
      : new URL(trimmed);

    if (parsed.protocol !== 'https:') return undefined;
    if (parsed.port) return undefined;
    if (isPrivateOrLocalHostname(parsed.hostname)) return undefined;
    if (parsed.hostname.toLowerCase() !== allowedHost.toLowerCase()) return undefined;
    if (parsed.username || parsed.password) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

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

  // Require at least one meaningful synchronized field so arbitrary JSON objects are rejected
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
      cache: 'no-store',
      headers: {
        Accept: accept,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        'User-Agent': 'GGH-Portfolio-ProjectSync/1.0',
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

async function readBoundedText(response: Response, maxBytes: number): Promise<string | null> {
  const contentLength = Number(response.headers.get('content-length') || '0');
  if (contentLength > maxBytes) return null;

  const reader = response.body?.getReader();
  if (!reader) {
    const text = await response.text();
    return text.length <= maxBytes ? text : null;
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(combined);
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

  // 1. Attempt live project metadata endpoints (/api/project-info -> /project-info.json)
  for (const relPath of target.metadataPaths) {
    try {
      const candidateUrl = `${target.origin}${relPath}?_sync=${cacheBuster}`;
      const res = await safeFetchApproved(candidateUrl, target, 'GET', 'application/json');
      if (!res.ok) continue;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json') && !contentType.includes('+json')) {
        // Reject HTML SPA fallbacks returned with HTTP 200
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
      // Continue to fallback metadata path or root availability probe
    }
  }

  // 2. Probe root deployment URL for verified availability & HTTP Last-Modified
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
      // Metadata endpoint responded 200 with valid JSON on the same deployment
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

  const target = APPROVED_TARGETS[projectId];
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
  const ids: ApprovedProjectId[] = ['jobhub-pro', 'healthlead-ai'];
  return Promise.all(ids.map((id) => syncProjectById(id, force)));
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  const rawProjectId = Array.isArray(req.query?.projectId)
    ? req.query?.projectId[0]
    : req.query?.projectId;
  const rawForce = Array.isArray(req.query?.force) ? req.query?.force[0] : req.query?.force;
  const force = rawForce === '1' || rawForce === 'true';

  try {
    if (rawProjectId && rawProjectId !== 'all') {
      if (!isApprovedProjectId(rawProjectId)) {
        res.status(400).json({ ok: false, error: 'Unapproved project identifier.' });
        return;
      }
      const project = await syncProjectById(rawProjectId, force);
      res.status(200).json({
        ok: true,
        syncedAt: new Date().toISOString(),
        project,
      });
      return;
    }

    const projects = await syncAllProjects(force);
    res.status(200).json({
      ok: true,
      syncedAt: new Date().toISOString(),
      projects,
    });
  } catch {
    res.status(502).json({
      ok: false,
      error: 'Unable to complete project synchronization right now.',
    });
  }
}
