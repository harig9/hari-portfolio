import type {
  ApprovedGitHubProfile,
  ApprovedGitHubUsername,
  ApprovedProjectId,
  AssetsStatusResponse,
  ContactRequestPayload,
  ContactResponsePayload,
  HealthResponse,
  ProjectSyncAllResponse,
  ProjectSyncSingleResponse,
} from '../../../shared/types/api.js';
import { FRONTEND_CONFIG } from '../config/env.js';

export interface ApiRequestOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  retries?: number;
  retryDelaysMs?: readonly number[];
  headers?: Record<string, string>;
  cache?: RequestCache;
}

export interface ApiClientError extends Error {
  status?: number;
  code?: string;
  isOffline?: boolean;
  isTimeout?: boolean;
  isAborted?: boolean;
  data?: unknown;
}

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_RETRY_DELAYS_MS = [450, 1100] as const;

function createApiError(
  message: string,
  extra: Partial<ApiClientError> = {}
): ApiClientError {
  const err = new Error(message) as ApiClientError;
  Object.assign(err, extra);
  return err;
}

function buildUrl(endpointPath: string, params?: Record<string, string | undefined>): string {
  const base = FRONTEND_CONFIG.apiBaseUrl;
  const rel = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const full = `${base}${rel}`;
  if (!params) return full;

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, v);
  }
  const query = qs.toString();
  return query ? `${full}?${query}` : full;
}

function delay(ms: number, externalSignal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = globalThis.setTimeout(resolve, ms);
    if (externalSignal) {
      if (externalSignal.aborted) {
        globalThis.clearTimeout(timer);
        reject(createApiError('Request cancelled.', { isAborted: true }));
        return;
      }
      externalSignal.addEventListener(
        'abort',
        () => {
          globalThis.clearTimeout(timer);
          reject(createApiError('Request cancelled.', { isAborted: true }));
        },
        { once: true }
      );
    }
  });
}

function mergeSignals(
  external: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (external) {
    if (external.aborted) {
      controller.abort();
    } else {
      external.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      globalThis.clearTimeout(timer);
      if (external) external.removeEventListener('abort', onExternalAbort);
    },
  };
}

export interface RawApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  isJson: boolean;
}

async function executeRequest<T>(
  method: 'GET' | 'POST',
  endpointPath: string,
  options: {
    params?: Record<string, string | undefined>;
    body?: unknown;
    timeoutMs?: number;
    signal?: AbortSignal;
    retries?: number;
    retryDelaysMs?: readonly number[];
    headers?: Record<string, string>;
    cache?: RequestCache;
  } = {}
): Promise<RawApiResult<T>> {
  const isSafeRead = method === 'GET';
  const maxRetries = isSafeRead ? (options.retries ?? DEFAULT_RETRY_DELAYS_MS.length) : 0;
  const retryDelays = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const timeoutMs = options.timeoutMs ?? 12000;
  const url = buildUrl(endpointPath, options.params);

  let lastError: ApiClientError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw createApiError('You appear to be offline. Please check your connection.', {
        isOffline: true,
        code: 'OFFLINE',
      });
    }

    const { signal, cleanup, didTimeout } = mergeSignals(options.signal, timeoutMs);
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(options.headers || {}),
      };
      if (method === 'POST') {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(url, {
        method,
        headers,
        cache: options.cache ?? (isSafeRead ? 'no-store' : 'default'),
        signal,
        ...(method === 'POST' && options.body !== undefined
          ? { body: JSON.stringify(options.body) }
          : {}),
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const isJson = contentType.includes('application/json') || contentType.includes('+json');
      const data = isJson ? ((await res.json().catch(() => null)) as T | null) : null;

      if (isSafeRead && attempt < maxRetries && RETRYABLE_STATUSES.has(res.status)) {
        lastError = createApiError(`Request temporarily returned HTTP ${res.status}.`, {
          status: res.status,
          data,
        });
        cleanup();
        await delay(retryDelays[Math.min(attempt, retryDelays.length - 1)], options.signal);
        continue;
      }

      return { ok: res.ok, status: res.status, data, isJson };
    } catch (err) {
      if (options.signal?.aborted) {
        throw createApiError('Request cancelled.', { isAborted: true, code: 'ABORTED' });
      }
      if (didTimeout()) {
        lastError = createApiError('Request timed out.', { isTimeout: true, code: 'TIMEOUT' });
      } else {
        lastError = createApiError(
          err instanceof Error ? err.message : 'Network request failed.',
          { isOffline: true, code: 'NETWORK_ERROR' }
        );
      }
      if (isSafeRead && attempt < maxRetries && !didTimeout()) {
        cleanup();
        await delay(retryDelays[Math.min(attempt, retryDelays.length - 1)], options.signal);
        continue;
      }
      throw lastError;
    } finally {
      cleanup();
    }
  }

  throw lastError || createApiError('API request could not be completed.');
}

export const apiClient = {
  getBaseUrl(): string {
    return FRONTEND_CONFIG.apiBaseUrl;
  },

  async checkHealth(options?: ApiRequestOptions): Promise<RawApiResult<HealthResponse>> {
    return executeRequest<HealthResponse>('GET', '/health', {
      timeoutMs: options?.timeoutMs ?? 6000,
      retries: options?.retries ?? 1,
      signal: options?.signal,
    });
  },

  async getAssetsStatus(options?: ApiRequestOptions): Promise<RawApiResult<AssetsStatusResponse>> {
    return executeRequest<AssetsStatusResponse>('GET', '/assets-status', {
      timeoutMs: options?.timeoutMs ?? 6000,
      retries: options?.retries ?? 1,
      cache: 'default',
      signal: options?.signal,
    });
  },

  async syncProjects(
    projectId: 'all' | ApprovedProjectId = 'all',
    force = false,
    options?: ApiRequestOptions
  ): Promise<RawApiResult<ProjectSyncAllResponse | ProjectSyncSingleResponse>> {
    return executeRequest<ProjectSyncAllResponse | ProjectSyncSingleResponse>(
      'GET',
      '/project-sync',
      {
        params: {
          projectId,
          force: force ? '1' : undefined,
          _t: Date.now().toString(36),
        },
        timeoutMs: options?.timeoutMs ?? 15000,
        retries: options?.retries ?? 1,
        headers: { 'Cache-Control': 'no-cache' },
        signal: options?.signal,
      }
    );
  },

  async getGitHubProfile(
    username: ApprovedGitHubUsername,
    force = false,
    options?: ApiRequestOptions
  ): Promise<RawApiResult<ApprovedGitHubProfile>> {
    return executeRequest<ApprovedGitHubProfile>('GET', '/github-profile', {
      params: {
        username,
        force: force ? '1' : undefined,
      },
      timeoutMs: options?.timeoutMs ?? 10000,
      retries: options?.retries ?? 0,
      signal: options?.signal,
    });
  },

  async submitContact(
    payload: ContactRequestPayload,
    options?: ApiRequestOptions
  ): Promise<RawApiResult<ContactResponsePayload>> {
    return executeRequest<ContactResponsePayload>('POST', '/contact', {
      body: payload,
      timeoutMs: options?.timeoutMs ?? 15000,
      retries: 0,
      signal: options?.signal,
    });
  },
};
