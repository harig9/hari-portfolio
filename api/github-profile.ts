import { fetchApprovedGitHubProfile } from '../backend/src/services/githubService.js';
import {
  isApprovedGitHubUsername,
  parseForceFlag,
} from '../backend/src/validators/projectSyncValidator.js';

interface VercelRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  const rawUsername = Array.isArray(req.query?.username)
    ? req.query?.username[0]
    : req.query?.username;
  const force = parseForceFlag(req.query?.force);

  if (!rawUsername || !isApprovedGitHubUsername(rawUsername)) {
    res.status(400).json({ ok: false, error: 'Unapproved GitHub username.' });
    return;
  }

  const result = await fetchApprovedGitHubProfile(rawUsername, force);
  res.status(result.status).json(result.payload);
}
