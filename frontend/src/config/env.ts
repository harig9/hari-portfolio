/**
 * Centralized frontend environment configuration.
 * Only public, non-secret VITE_* variables are read here.
 */
function normalizeApiBaseUrl(raw: string | undefined): string {
  const trimmed = (raw || '/api').trim();
  if (!trimmed) return '/api';
  return trimmed.replace(/\/+$/, '');
}

const metaEnv = (typeof import.meta !== 'undefined' && import.meta.env
  ? import.meta.env
  : {}) as Record<string, string | undefined>;

export const FRONTEND_CONFIG = {
  apiBaseUrl: normalizeApiBaseUrl(metaEnv.VITE_API_BASE_URL),
  resumeUrl: (metaEnv.VITE_RESUME_URL || '').trim(),
} as const;
