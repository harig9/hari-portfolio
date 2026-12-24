# Migration Report — Full-Stack Architecture Refactor

## 1. Previous Architecture
- Flat root-level layout mixing frontend HTML/CSS/JS/TS, backend `server.ts`, Vercel `api/` functions, and `public/assets/`.
- Duplicate/split asset locations (`public/assets/profile.jpg`, `public/assets/full-stack-certificate.pdf`, `public/assets/certificates/*`, `public/assets/railway-viewer.html`).
- Frontend made raw `fetch()` calls directly to `/api/project-sync`, `/api/contact`, and `https://api.github.com/*`.
- Business logic lived directly inside `api/contact.ts` and `api/project-sync.ts`, and Express `server.ts` had no `/api/health`, CORS middleware, rate limiter, centralized error handler, or GitHub proxy endpoint.
- No automated unit or integration test suite.

**Recoverable Pre-Refactor Backup:** `/tmp/hari-portfolio-pre-refactor-backup.tar.gz` (excludes `node_modules`, `.git`, `dist`, `.env`, and raw upload folder).

---

## 2. Updated Architecture
- **`frontend/`:** Dedicated Vite root with organized `public/assets/{images,certificates,projects,resume}`, `src/{components,config,data,scripts,sections,services,styles,utils}`, `index.html`, `package.json`, `vite.config.ts`, and `.env.example`.
- **`backend/`:** Dedicated Node.js + Express + TypeScript API with `config/`, `controllers/`, `middleware/`, `routes/`, `services/`, `utils/`, `validators/`, `app.ts`, `server.ts`, `package.json`, `tsconfig.json`, and `.env.example`.
- **`shared/`:** Shared TypeScript API contracts (`types/api.ts`) and approved constants (`constants/projects.ts`).
- **`api/`:** Five thin Vercel serverless adapters (`health.ts`, `contact.ts`, `project-sync.ts`, `assets-status.ts`, `github-profile.ts`) reusing `backend/src/services/*` with zero duplicated logic.
- **`tests/`:** 23 automated tests across `frontend/`, `backend/`, and `integration/` using Node's built-in test runner (`node:test`).
- **`docs/`:** Full architecture, API, environment, deployment, testing, and migration documentation.

---

## 3. Files Moved & Reorganized

| Previous Path | New Path |
|---|---|
| `index.html` | `frontend/index.html` |
| `css/style.css` | `frontend/src/styles/style.css` |
| `js/certificates.js` | `frontend/src/components/certificates.js` |
| `js/script.js` | `frontend/src/scripts/main.js` |
| `src/learningJourney.ts` | `frontend/src/sections/learningJourney.ts` |
| `src/projectsSync.ts` | `frontend/src/sections/projectsSync.ts` |
| `src/data/learningJourney.ts` | `frontend/src/data/learningJourney.ts` |
| `src/data/projectsRegistry.ts` | `frontend/src/data/projectsRegistry.ts` |
| `public/assets/profile.jpg` | `frontend/public/assets/images/profile.jpg` |
| `public/assets/full-stack-certificate.pdf` | `frontend/public/assets/certificates/full-stack-certificate.pdf` |
| `public/assets/java-certificate.pdf` | `frontend/public/assets/certificates/java-certificate.pdf` |
| `public/assets/java-certificate.png` | `frontend/public/assets/certificates/java-certificate.png` |
| `public/assets/certificates/*` | `frontend/public/assets/certificates/*` |
| `public/assets/healthlead-ai-thumbnail.jpg` | `frontend/public/assets/projects/healthlead-ai-thumbnail.jpg` |
| `public/assets/railway-viewer.html` | `frontend/public/assets/projects/railway-viewer.html` |
| `public/robots.txt`, `public/sitemap.xml` | `frontend/public/robots.txt`, `frontend/public/sitemap.xml` |
| `server.ts` | Split into `backend/src/{app,server,config,controllers,middleware,routes,services,utils,validators}/` |
| `vite.config.ts` | `frontend/vite.config.ts` |
| `api/contact.ts`, `api/project-sync.ts` | Converted to thin adapters importing `backend/src/services/*` |

Superseded legacy root copies were removed after verification (`public/assets/aistudio/` was left untouched and remains excluded from `dist/`, `.gitignore`, and the release ZIP).

---

## 4. Errors Identified & Fixed During Refactor

1. **Obsolete `timerId` in `submitContactToFormspree` (`frontend/src/scripts/main.js`):** Removed the leftover `finally { window.clearTimeout(timerId); }` after moving timeout control into `apiClient`.
2. **Backend strict TypeScript `RequestInit.cache` error (`backend/src/services/projectSyncService.ts`):** Removed the DOM-only `cache: 'no-store'` fetch option; `Cache-Control` headers and query-string cache busters already prevent caching under pure Node `ES2022` types.
3. **Root directory resolution across `tsx` vs compiled `backend/dist/`:** Updated `backend/src/config/env.ts` to walk upward reliably to locate the workspace root regardless of source vs compiled output depth.
4. **Asset path updates:** Synchronized every reference to `/assets/images/profile.jpg`, `/assets/certificates/*`, and `/assets/projects/*` across HTML, certificate registry, project registry, JS config, Vite config, and backend `assetsService`.

---

## 5. Remaining External Issues
- **Google Drive Resume URL (`HTTP 401`):** Update sharing permission to *Anyone with the link → Viewer*, or provide a public PDF URL via `VITE_RESUME_URL`.
- **HealthLead AI live URL (`HTTP 404`):** External deployment currently offline; portfolio UI handles it gracefully.
- **GitHub unauthenticated rate limits:** Optional `GITHUB_TOKEN` in backend environment resolves shared IP `429` responses.

---

## 6. Deployment Readiness
- **Status:** **Conditional Go** (ready for GitHub push and Vercel deployment once resume sharing permission is made public).
- **No push to GitHub and no production deployment** were performed.
