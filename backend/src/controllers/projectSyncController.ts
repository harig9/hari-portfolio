import type { Request, Response } from 'express';
import { syncAllProjects, syncProjectById } from '../services/projectSyncService.js';
import { isApprovedProjectId, parseForceFlag } from '../validators/projectSyncValidator.js';

export async function getProjectSync(req: Request, res: Response): Promise<void> {
  const rawProjectId =
    typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';
  const force = parseForceFlag(req.query.force);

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
