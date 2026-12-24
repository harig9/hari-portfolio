import type {
  ApprovedGitHubProfile,
  ApprovedGitHubUsername,
} from '../../../shared/types/api.js';
import { getRuntimeConfig } from '../config/env.js';

interface CacheEntry {
  profile: ApprovedGitHubProfile;
  fetchedAtMs: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const FORCE_COOLDOWN_MS = 10 * 1000;
const FETCH_TIMEOUT_MS = 8000;

const profileCache = new Map<ApprovedGitHubUsername, CacheEntry>();

function formatResetTime(resetHeader: string | null): string {
  const epochSec = Number(resetHeader);
  if (!Number.isFinite(epochSec) || epochSec <= 0) return '';
  try {
    return new Date(epochSec * 1000).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export async function fetchApprovedGitHubProfile(
  username: ApprovedGitHubUsername,
  force = false
): Promise<{ status: number; payload: ApprovedGitHubProfile | { ok: false; error: string } }> {
  const now = Date.now();
  const cached = profileCache.get(username);
  if (cached) {
    const age = now - cached.fetchedAtMs;
    if ((!force && age < CACHE_TTL_MS) || (force && age < FORCE_COOLDOWN_MS)) {
      return {
        status: 200,
        payload: { ...cached.profile, fromCache: true },
      };
    }
  }

  const { githubToken } = getRuntimeConfig();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GGH-Portfolio-API/2.0',
  };
  if (githubToken) {
    headers.Authorization = `Bearer ${githubToken}`;
  }

  try {
    const encoded = encodeURIComponent(username);
    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encoded}`, {
        headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }),
      fetch(
        `https://api.github.com/users/${encoded}/repos?sort=updated&direction=desc&per_page=100`,
        {
          headers,
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        }
      ),
    ]);

    const rateLimited =
      userRes.status === 403 ||
      userRes.status === 429 ||
      reposRes.status === 403 ||
      reposRes.status === 429;

    if (!userRes.ok) {
      const resetAt = formatResetTime(userRes.headers.get('x-ratelimit-reset'));
      const rateMsg = resetAt
        ? `GitHub API rate limit reached (resets around ${resetAt}).`
        : 'GitHub API rate limit reached temporarily.';
      if (cached) {
        return {
          status: 200,
          payload: {
            ...cached.profile,
            fromCache: true,
            staleWarning: rateLimited
              ? `${rateMsg} Showing cached snapshot.`
              : `Unable to refresh from GitHub (HTTP ${userRes.status}); showing cached snapshot.`,
          },
        };
      }
      return {
        status: rateLimited ? 429 : 502,
        payload: {
          ok: false,
          error: rateLimited ? rateMsg : `GitHub API returned HTTP ${userRes.status}.`,
        },
      };
    }

    const user = (await userRes.json()) as Record<string, unknown>;
    let repos: Array<Record<string, unknown>> = [];
    let staleWarning: string | undefined;

    if (reposRes.ok) {
      const parsedRepos = (await reposRes.json()) as unknown;
      if (Array.isArray(parsedRepos)) {
        repos = parsedRepos as Array<Record<string, unknown>>;
      }
    } else if (cached) {
      repos = cached.profile.repos;
      staleWarning = 'Repositories list could not be refreshed; showing cached repositories.';
    }

    const profile: ApprovedGitHubProfile = {
      ok: true,
      username,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      ...(staleWarning ? { staleWarning } : {}),
      user,
      repos,
    };
    profileCache.set(username, { profile, fetchedAtMs: Date.now() });
    return { status: 200, payload: profile };
  } catch {
    if (cached) {
      return {
        status: 200,
        payload: {
          ...cached.profile,
          fromCache: true,
          staleWarning: 'Unable to reach GitHub right now; showing cached snapshot.',
        },
      };
    }
    return {
      status: 502,
      payload: {
        ok: false,
        error: 'Unable to reach GitHub API right now.',
      },
    };
  }
}
