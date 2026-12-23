import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { processContactSubmission } from './api/contact.ts';
import {
  isApprovedProjectId,
  syncAllProjects,
  syncProjectById,
} from './api/project-sync.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const SAFE_HOST_HEADER_RE = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/i;

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function resolvePublicBaseUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid APP_URL and fall back
    }
  }

  const rawHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim();
  const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (
    rawHost &&
    SAFE_HOST_HEADER_RE.test(rawHost) &&
    (rawProto === 'https' || rawProto === 'http')
  ) {
    try {
      const parsed = new URL(`${rawProto}://${rawHost}`);
      const hostname = parsed.hostname.toLowerCase();
      if (
        hostname !== 'localhost' &&
        hostname !== '127.0.0.1' &&
        hostname !== '0.0.0.0' &&
        !hostname.endsWith('.local')
      ) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed Host header and fall back safely
    }
  }

  return '';
}

function assetExists(fileName: string): boolean {
  const rootAssetsPath = path.join(__dirname, 'assets', fileName);
  const publicPath = path.join(__dirname, 'public', 'assets', fileName);
  const distPath = path.join(__dirname, 'dist', 'assets', fileName);
  return fs.existsSync(rootAssetsPath) || fs.existsSync(publicPath) || fs.existsSync(distPath);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const sitemapLine = baseUrl ? `\nSitemap: ${baseUrl}/sitemap.xml\n` : '';
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\n${sitemapLine}`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const rawBaseUrl = resolvePublicBaseUrl(req);
    if (!rawBaseUrl) {
      res
        .type('application/xml')
        .send(
          '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n'
        );
      return;
    }
    const baseUrl = escapeXml(rawBaseUrl);
    const lastMod = new Date().toISOString().slice(0, 10);
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${baseUrl}/</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
      );
  });

  const staticAssetOptions = {
    fallthrough: true,
    acceptRanges: true,
    maxAge: isProduction ? '1d' : '1h',
    setHeaders(res: express.Response, filePath: string) {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.pdf') {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', isProduction ? 'public, max-age=86400' : 'public, max-age=3600');
      } else if (ext === '.webp') {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', isProduction ? 'public, max-age=86400' : 'public, max-age=3600');
      } else if (ext === '.png') {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', isProduction ? 'public, max-age=86400' : 'public, max-age=3600');
      }
    },
  };

  // Serve static files placed in public/assets/ and root assets/ at /assets/*
  const publicAssetsDir = path.join(__dirname, 'public', 'assets');
  if (fs.existsSync(publicAssetsDir)) {
    app.use('/assets', express.static(publicAssetsDir, staticAssetOptions));
  }
  const rootAssetsDir = path.join(__dirname, 'assets');
  if (fs.existsSync(rootAssetsDir)) {
    app.use('/assets', express.static(rootAssetsDir, staticAssetOptions));
  }
  const distAssetsDir = path.join(__dirname, 'dist', 'assets');
  if (isProduction && fs.existsSync(distAssetsDir)) {
    app.use('/assets', express.static(distAssetsDir, staticAssetOptions));
  }

  // Never serve SPA HTML fallback for missing static assets (prevents corrupt PDF/image downloads)
  app.use('/assets', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).type('text/plain').send('Asset not found.');
  });

  // Check whether portfolio photo and certificate files exist without triggering browser 404 console errors
  app.get('/api/assets-status', (_req, res) => {
    res.json({
      photo: assetExists('profile.jpg'),
      certificates: {
        'edu-tantr-fswd': assetExists('full-stack-certificate.pdf'),
        'simplilearn-java-oops': assetExists('java-certificate.pdf'),
        'reliance-python-programming': assetExists('certificates/python-programming-reliance-foundation.pdf'),
        'outskill-ai-orchestrator': assetExists('certificates/ai-orchestrator-workshop-outskill.pdf'),
        'lfv-application-screening': assetExists('certificates/application-screening-light-for-volunteer.webp'),
        'iitg-product-matters-6': assetExists('certificates/product-matters-6-ecell-iit-guwahati.pdf'),
        'brainic-career-guidance': assetExists('certificates/career-guidance-webinar-brainic-academy.pdf'),
      },
      certificateImages: {
        'simplilearn-java-oops': assetExists('java-certificate.png'),
        'lfv-application-screening': assetExists('certificates/application-screening-light-for-volunteer.webp'),
      },
      certificateThumbnails: {
        'edu-tantr-fswd': assetExists('certificates/thumbnails/full-stack-certificate.webp'),
        'simplilearn-java-oops': assetExists('java-certificate.png'),
        'reliance-python-programming': assetExists('certificates/thumbnails/python-programming-reliance-foundation.webp'),
        'outskill-ai-orchestrator': assetExists('certificates/thumbnails/ai-orchestrator-workshop-outskill.webp'),
        'lfv-application-screening': assetExists('certificates/application-screening-light-for-volunteer.webp'),
        'iitg-product-matters-6': assetExists('certificates/thumbnails/product-matters-6-ecell-iit-guwahati.webp'),
        'brainic-career-guidance': assetExists('certificates/thumbnails/career-guidance-webinar-brainic-academy.webp'),
      },
      resumeUrl: process.env.VITE_RESUME_URL?.trim() || '',
    });
  });

  // Server-side approved-domain project synchronization & availability proxy
  app.get('/api/project-sync', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');

    const rawProjectId =
      typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';
    const force = req.query.force === '1' || req.query.force === 'true';

    try {
      if (rawProjectId && rawProjectId !== 'all') {
        if (!isApprovedProjectId(rawProjectId)) {
          res.status(400).json({ ok: false, error: 'Unapproved project identifier.' });
          return;
        }
        const project = await syncProjectById(rawProjectId, force);
        res.json({
          ok: true,
          syncedAt: new Date().toISOString(),
          project,
        });
        return;
      }

      const projects = await syncAllProjects(force);
      res.json({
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
  });

  // Server-side Formspree contact proxy (shared with Vercel serverless api/contact.ts)
  app.post('/api/contact', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    const result = await processContactSubmission(req.body);
    res.status(result.status).json(result.payload);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio server running at http://localhost:${PORT}`);
  });
}

startServer();
