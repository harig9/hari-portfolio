import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  FRONTEND_ASSETS_DIR,
  FRONTEND_DIST_DIR,
  getRuntimeConfig,
} from './config/env.js';
import { getRobotsTxt, getSitemapXml } from './controllers/seoController.js';
import { createCorsMiddleware } from './middleware/cors.js';
import {
  apiNotFoundHandler,
  centralizedErrorHandler,
} from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import apiRoutes from './routes/apiRoutes.js';

export interface CreateAppOptions {
  serveFrontendDist?: boolean;
  mountAssets?: boolean;
  allowedOrigins?: readonly string[];
}

export function createApp(options: CreateAppOptions = {}): express.Express {
  const config = getRuntimeConfig();
  const {
    serveFrontendDist = false,
    mountAssets = true,
    allowedOrigins = config.allowedOrigins,
  } = options;

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(express.json({ limit: '64kb' }));

  // SEO files
  app.get('/robots.txt', getRobotsTxt);
  app.get('/sitemap.xml', getSitemapXml);

  // REST API routes (restricted CORS + rate limiting + centralized errors)
  app.use('/api', createCorsMiddleware(allowedOrigins), apiRoutes, apiNotFoundHandler);

  if (mountAssets) {
    const staticAssetOptions = {
      fallthrough: true,
      acceptRanges: true,
      maxAge: config.isProduction ? '1d' : '1h',
      setHeaders(res: express.Response, filePath: string) {
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.pdf') {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader(
            'Cache-Control',
            config.isProduction ? 'public, max-age=86400' : 'public, max-age=3600'
          );
        } else if (ext === '.webp') {
          res.setHeader('Content-Type', 'image/webp');
          res.setHeader(
            'Cache-Control',
            config.isProduction ? 'public, max-age=86400' : 'public, max-age=3600'
          );
        } else if (ext === '.png') {
          res.setHeader('Content-Type', 'image/png');
          res.setHeader(
            'Cache-Control',
            config.isProduction ? 'public, max-age=86400' : 'public, max-age=3600'
          );
        } else if (ext === '.jpg' || ext === '.jpeg') {
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader(
            'Cache-Control',
            config.isProduction ? 'public, max-age=86400' : 'public, max-age=3600'
          );
        } else if (ext === '.html') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
        }
      },
    };

    if (fs.existsSync(FRONTEND_ASSETS_DIR)) {
      app.use('/assets', express.static(FRONTEND_ASSETS_DIR, staticAssetOptions));
    }

    const distAssetsDir = path.join(FRONTEND_DIST_DIR, 'assets');
    if (config.isProduction && fs.existsSync(distAssetsDir)) {
      app.use('/assets', express.static(distAssetsDir, staticAssetOptions));
    }

    // Never serve SPA HTML fallback for missing static assets (prevents corrupt PDF/image downloads)
    app.use('/assets', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).type('text/plain').send('Asset not found.');
    });
  }

  if (serveFrontendDist && fs.existsSync(FRONTEND_DIST_DIR)) {
    app.use(express.static(FRONTEND_DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
    });
  }

  app.use(centralizedErrorHandler);
  return app;
}
