import fs from 'fs';
import path from 'path';
import { CERTIFICATE_ASSET_MAP } from '../../../shared/constants/projects.js';
import type { AssetsStatusResponse } from '../../../shared/types/api.js';
import {
  FRONTEND_ASSETS_DIR,
  FRONTEND_DIST_DIR,
  getRuntimeConfig,
} from '../config/env.js';

function assetExists(relativePath: string): boolean {
  const normalized = relativePath.replace(/^\/+/, '');
  const baseDirs = [FRONTEND_ASSETS_DIR, path.join(FRONTEND_DIST_DIR, 'assets')];

  for (const baseDir of baseDirs) {
    const resolved = path.resolve(baseDir, normalized);
    if (!resolved.startsWith(baseDir + path.sep)) {
      return false;
    }
    if (fs.existsSync(resolved)) {
      return true;
    }
  }
  return false;
}

export function getAssetsStatus(): AssetsStatusResponse {
  const { resumeUrl } = getRuntimeConfig();

  const certificates: Record<string, boolean> = {};
  for (const [id, rel] of Object.entries(CERTIFICATE_ASSET_MAP.files)) {
    certificates[id] = assetExists(rel);
  }

  const certificateImages: Record<string, boolean> = {};
  for (const [id, rel] of Object.entries(CERTIFICATE_ASSET_MAP.images)) {
    certificateImages[id] = assetExists(rel);
  }

  const certificateThumbnails: Record<string, boolean> = {};
  for (const [id, rel] of Object.entries(CERTIFICATE_ASSET_MAP.thumbnails)) {
    certificateThumbnails[id] = assetExists(rel);
  }

  return {
    ok: true,
    photo: assetExists('images/profile.jpg'),
    certificates,
    certificateImages,
    certificateThumbnails,
    railwayViewer: assetExists('projects/railway-viewer.html'),
    resumeUrl,
  };
}
