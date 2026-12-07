import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const ROOT_DIR =
  typeof import.meta.dirname === 'string'
    ? import.meta.dirname
    : path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_SITE_URL = 'https://hari-portfolio.vercel.app';

function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Ignore invalid URL values
  }
  return '';
}

function resolveSiteUrl(): string {
  const configured =
    normalizeHttpUrl(process.env.APP_URL || '') ||
    normalizeHttpUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL || '') ||
    normalizeHttpUrl(process.env.VERCEL_URL || '');

  return configured || DEFAULT_SITE_URL;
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

          // Sync deployment URL in dist/index.html, dist/robots.txt, and dist/sitemap.xml
          for (const relPath of ['index.html', 'robots.txt', 'sitemap.xml']) {
            const target = path.join(distDir, relPath);
            if (fs.existsSync(target)) {
              const content = fs.readFileSync(target, 'utf8');
              const updated = content.replaceAll(DEFAULT_SITE_URL, siteUrl);
              if (updated !== content) {
                fs.writeFileSync(target, updated, 'utf8');
              }
            }
          }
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
