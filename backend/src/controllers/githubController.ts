import type { Request, Response } from 'express';
import { fetchApprovedGitHubProfile } from '../services/githubService.js';
import {
  isApprovedGitHubUsername,
  parseForceFlag,
} from '../validators/projectSyncValidator.js';

export async function getGitHubProfile(req: Request, res: Response): Promise<void> {
  const rawUsername =
    typeof req.query.username === 'string' ? req.query.username.trim() : '';
  const force = parseForceFlag(req.query.force);

  if (!rawUsername || !isApprovedGitHubUsername(rawUsername)) {
    res.status(400).json({ ok: false, error: 'Unapproved GitHub username.' });
    return;
  }

  const result = await fetchApprovedGitHubProfile(rawUsername, force);
  res.status(result.status).json(result.payload);
}
