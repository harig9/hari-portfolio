import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  isApprovedProjectId,
  syncAllProjects,
  syncProjectById,
} from './api/project-sync.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface ContactPayload {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

function isValidEmail(raw: string): boolean {
  const email = raw.trim();
  if (!email || email.length > 160 || /\s/.test(email)) return false;

  const parts = email.split('@');
  if (parts.length !== 2) return false;

  const [local, domain] = parts;
  if (!local || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;

  if (!domain || domain.length < 3 || domain.length > 253) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..') || !domain.includes('.')) {
    return false;
  }

  const labels = domain.split('.');
  if (
    labels.some(
      (label) =>
        !label ||
        label.length > 63 ||
        label.startsWith('-') ||
        label.endsWith('-') ||
        !/^[a-zA-Z0-9-]+$/.test(label)
    )
  ) {
    return false;
  }

  const tld = labels[labels.length - 1];
  return /^[a-zA-Z]{2,}$/.test(tld) || /^xn--[a-zA-Z0-9-]{2,}$/i.test(tld);
}

function isValidFormspreeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'formspree.io' || parsed.hostname.endsWith('.formspree.io'))
    );
  } catch {
    return false;
  }
}

const DEFAULT_PUBLIC_SITE_URL = 'https://hari-portfolio.vercel.app';

function resolvePublicBaseUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return envUrl.replace(/\/+$/, '');
      }
    } catch {
      // Ignore invalid APP_URL and fall back
    }
  }
  const host = req.get('x-forwarded-host') || req.get('host');
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return `${proto}://${host}`.replace(/\/+$/, '');
  }
  return DEFAULT_PUBLIC_SITE_URL;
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
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${baseUrl}/</loc>\n    <lastmod>2026-12-01</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
      );
  });

  // Serve static files placed in public/assets/ and root assets/ at /assets/*
  const publicAssetsDir = path.join(__dirname, 'public', 'assets');
  if (fs.existsSync(publicAssetsDir)) {
    app.use('/assets', express.static(publicAssetsDir));
  }
  const rootAssetsDir = path.join(__dirname, 'assets');
  if (fs.existsSync(rootAssetsDir)) {
    app.use('/assets', express.static(rootAssetsDir));
  }

  // Check whether portfolio photo and certificate files exist without triggering browser 404 console errors
  app.get('/api/assets-status', (_req, res) => {
    res.json({
      photo: assetExists('profile.jpg'),
      certificates: {
        'edu-tantr-fswd': assetExists('full-stack-certificate.pdf'),
        'simplilearn-java-oops': assetExists('java-certificate.pdf'),
      },
      certificateImages: {
        'simplilearn-java-oops': assetExists('java-certificate.png'),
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

  // Server-side Formspree contact proxy (keeps FORMSPREE_ENDPOINT out of client JS)
  app.post('/api/contact', async (req, res) => {
    const body = (req.body || {}) as ContactPayload;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ ok: false, error: 'Please enter your name (2–100 characters).' });
      return;
    }
    if (!isValidEmail(email) || email.length > 160) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }
    if (subject.length < 3 || subject.length > 150) {
      res.status(400).json({ ok: false, error: 'Please enter a subject (3–150 characters).' });
      return;
    }
    if (message.length < 10 || message.length > 3000) {
      res.status(400).json({ ok: false, error: 'Please enter a message (10–3000 characters).' });
      return;
    }

    const formspreeEndpoint = process.env.FORMSPREE_ENDPOINT?.trim() || '';
    const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';

    if (!formspreeEndpoint || !isValidFormspreeUrl(formspreeEndpoint)) {
      res.status(200).json({
        ok: false,
        unconfigured: true,
        message:
          'Direct contact options are ready below. Choose Email or WhatsApp to send your pre-filled message right away.',
      });
      return;
    }

    try {
      const upstream = await fetch(formspreeEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(9000),
        body: JSON.stringify({
          name,
          email,
          _replyto: email,
          _subject: `[Portfolio] ${subject}`,
          subject,
          message,
          ...(contactToEmail ? { recipient: contactToEmail } : {}),
        }),
      });

      const responseData = (await upstream.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        errors?: Array<{ field?: string; message?: string }>;
      };

      if (!upstream.ok) {
        const upstreamError =
          responseData.error ||
          responseData.errors?.map((e) => e.message).filter(Boolean).join(', ') ||
          'Formspree could not accept this submission right now.';
        const statusCode =
          upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502;
        res.status(statusCode).json({
          ok: false,
          error: upstreamError,
          ...(Array.isArray(responseData.errors) ? { errors: responseData.errors } : {}),
        });
        return;
      }

      res.json({
        ok: true,
        message: 'Your message has been sent successfully via Formspree.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Unable to reach Formspree right now. Please try again or use the direct email option.',
      });
    }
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
