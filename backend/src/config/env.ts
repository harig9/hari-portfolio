import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function findRepoRoot(startDir: string): string {
  let current = path.resolve(startDir);
  for (let depth = 0; depth < 7; depth += 1) {
    if (
      fs.existsSync(path.join(current, 'frontend', 'index.html')) ||
      (fs.existsSync(path.join(current, 'package.json')) &&
        fs.existsSync(path.join(current, 'backend')))
    ) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(__dirname, '..', '..', '..');
}

export const REPO_ROOT = findRepoRoot(__dirname);
export const FRONTEND_ROOT = path.join(REPO_ROOT, 'frontend');
export const FRONTEND_PUBLIC_DIR = path.join(FRONTEND_ROOT, 'public');
export const FRONTEND_ASSETS_DIR = path.join(FRONTEND_PUBLIC_DIR, 'assets');
export const FRONTEND_DIST_DIR = path.join(REPO_ROOT, 'dist');

export const APP_VERSION = '2.0.0';
export const SERVICE_NAME = 'hari-portfolio-api';

function parseOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed origin entries
  }
  return null;
}

export function getAllowedCorsOrigins(): string[] {
  const origins = new Set<string>([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://hari-portfolio-umber.vercel.app',
  ]);

  const envCandidates = [
    process.env.FRONTEND_URL || '',
    process.env.APP_URL || '',
    ...(process.env.CORS_ORIGINS || '').split(','),
  ];

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    envCandidates.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  if (process.env.VERCEL_URL) {
    envCandidates.push(`https://${process.env.VERCEL_URL}`);
  }

  for (const candidate of envCandidates) {
    const origin = parseOrigin(candidate);
    if (origin) origins.add(origin);
  }

  return Array.from(origins);
}

export function getRuntimeConfig(withFrontendDefault = false) {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const defaultPort = withFrontendDefault ? 3000 : 5000;
  const rawPort = Number(process.env.PORT);
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : defaultPort;

  return {
    port,
    nodeEnv,
    isProduction: nodeEnv === 'production',
    appUrl: process.env.APP_URL?.trim() || '',
    frontendUrl: process.env.FRONTEND_URL?.trim() || 'http://localhost:5173',
    formspreeEndpoint: process.env.FORMSPREE_ENDPOINT?.trim() || '',
    contactToEmail: process.env.CONTACT_TO_EMAIL?.trim() || '',
    resumeUrl: process.env.VITE_RESUME_URL?.trim() || '',
    githubToken: process.env.GITHUB_TOKEN?.trim() || '',
    requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS) || 9000,
    allowedOrigins: getAllowedCorsOrigins(),
  };
}
