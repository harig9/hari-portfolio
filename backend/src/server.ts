import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApp } from './app.js';
import {
  FRONTEND_DIST_DIR,
  FRONTEND_ROOT,
  REPO_ROOT,
  getRuntimeConfig,
} from './config/env.js';
import { centralizedErrorHandler } from './middleware/errorHandler.js';

// Load backend/.env first when present, then fall back to root .env (never throws if absent)
const backendEnvPath = path.join(REPO_ROOT, 'backend', '.env');
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}
dotenv.config({ path: path.join(REPO_ROOT, '.env') });

const withFrontend = process.argv.includes('--with-frontend');
const config = getRuntimeConfig(withFrontend);

async function startServer() {
  const serveDist =
    config.isProduction && fs.existsSync(path.join(FRONTEND_DIST_DIR, 'index.html'));

  const app = createApp({
    mountAssets: withFrontend || serveDist,
    serveFrontendDist: serveDist,
  });

  if (withFrontend && !config.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.join(FRONTEND_ROOT, 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use(centralizedErrorHandler);
  } else if (!withFrontend && !serveDist) {
    app.get('/', (_req, res) => {
      res.status(200).json({
        ok: true,
        service: 'hari-portfolio-api',
        health: '/api/health',
      });
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    const modeLabel = withFrontend
      ? 'Full-Stack Dev/Preview'
      : serveDist
        ? 'Production Full-Stack'
        : 'Standalone Backend API';
    console.log(`[${modeLabel}] running at http://localhost:${config.port}`);
    console.log(`Health endpoint: http://localhost:${config.port}/api/health`);
  });
}

// Keep unused express import out of runtime issues if tree-shaken
void express;

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
