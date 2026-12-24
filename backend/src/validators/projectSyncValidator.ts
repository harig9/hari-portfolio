import {
  APPROVED_GITHUB_USERNAMES,
  APPROVED_PROJECT_IDS,
} from '../../../shared/constants/projects.js';
import type {
  ApprovedGitHubUsername,
  ApprovedProjectId,
} from '../../../shared/types/api.js';

export function isApprovedProjectId(value: string): value is ApprovedProjectId {
  return (APPROVED_PROJECT_IDS as readonly string[]).includes(value);
}

export function isApprovedGitHubUsername(value: string): value is ApprovedGitHubUsername {
  return (APPROVED_GITHUB_USERNAMES as readonly string[]).includes(value);
}

export function parseForceFlag(raw: unknown): boolean {
  const val = Array.isArray(raw) ? raw[0] : raw;
  return val === '1' || val === 'true';
}
