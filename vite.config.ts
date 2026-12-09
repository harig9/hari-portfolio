import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const ROOT_DIR =
  typeof import.meta.dirname === 'string'
    ? import.meta.dirname
    : path.dirname(fileURLToPath(import.meta.url));

function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Ignore invalid URL values
  }
  return '';
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function resolveSiteUrl(): string {
  return (
    normalizeHttpUrl(process.env.APP_URL || '') ||
    normalizeHttpUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL || '') ||
    normalizeHttpUrl(process.env.VERCEL_URL || '')
  );
}

export default defineConfig(() => {
  const siteUrl = resolveSiteUrl();

  return {
    plugins: [
      {
        name: 'portfolio-build-finalize',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const distAssets = path.resolve(distDir, 'assets');

          // Exclude unused raw AI Studio attachment copies and README docs from production bundle
          const unusedUploadsDir = path.join(distAssets, 'aistudio');
          if (fs.existsSync(unusedUploadsDir)) {
            fs.rmSync(unusedUploadsDir, { recursive: true, force: true });
          }
          const assetsReadme = path.join(distAssets, 'README.txt');
          if (fs.existsSync(assetsReadme)) {
            fs.rmSync(assetsReadme, { force: true });
          }

          if (!siteUrl) {
            return;
          }

          const htmlPath = path.join(distDir, 'index.html');
          if (fs.existsSync(htmlPath)) {
            let html = fs.readFileSync(htmlPath, 'utf8');
            html = html
              .replace(
                '<meta property="og:type" content="website" />',
                `<link rel="canonical" href="${escapeXml(siteUrl)}/" />\n    <meta property="og:type" content="website" />\n    <meta property="og:url" content="${escapeXml(siteUrl)}/" />`
              )
              .replaceAll('content="/assets/profile.jpg"', `content="${escapeXml(siteUrl)}/assets/profile.jpg"`);
            fs.writeFileSync(htmlPath, html, 'utf8');
          }

          const robotsPath = path.join(distDir, 'robots.txt');
          fs.writeFileSync(
            robotsPath,
            `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
            'utf8'
          );

          const sitemapPath = path.join(distDir, 'sitemap.xml');
          const lastMod = new Date().toISOString().slice(0, 10);
          fs.writeFileSync(
            sitemapPath,
            `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${escapeXml(siteUrl)}/</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`,
            'utf8'
          );
        },
      },
    ],
    resolve: {
      alias: {
        '@': ROOT_DIR,
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
