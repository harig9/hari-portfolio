import {
  syncAllProjects,
  syncProjectById,
} from '../backend/src/services/projectSyncService.js';
import {
  isApprovedProjectId,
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

export { isApprovedProjectId, syncAllProjects, syncProjectById };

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
  const force = parseForceFlag(req.query?.force);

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
