# Architecture Overview

## High-Level Design

This portfolio uses a **cleanly separated full-stack architecture** inside a single repository so the existing fast Vite + Vanilla ES6+/TypeScript UI and Express + TypeScript backend remain easy to maintain, test, and deploy without introducing unnecessary framework rewrites.

```text
Browser (frontend/)
  │
  │  Relative "/api/*" (same-origin on Vercel / Vite dev proxy)
  │  OR absolute VITE_API_BASE_URL (when backend hosted on Render)
  ▼
API Gateway Layer
  ├── Vercel Deployment:  api/*.ts (thin serverless adapters)
  └── Node/Render/Local:  backend/src/app.ts (Express + middleware)
  │
  ▼
Shared Business Logic (backend/src/services/* + validators/* + shared/*)
  ├── contactService.ts       → Formspree HTTPS proxy
  ├── projectSyncService.ts   → Approved-host live availability & metadata sync
  ├── githubService.ts        → Approved-username GitHub API proxy + TTL cache
  └── assetsService.ts        → Public asset integrity check
```

## Layer Responsibilities

### 1. Frontend (`frontend/`)
- **Preserves 100% of existing UI/UX:** Hero, About, Profile Photos, Technical Skills, Education, Experience, Projects, Railway Excel Dashboard, Learning Journey, Certifications, GitHub Profiles, Resume, Contact Form, Dark/Light Mode, typing animation, and modals.
- **Centralized API client (`frontend/src/services/apiClient.ts`):**
  - Reads `VITE_API_BASE_URL` (default `/api`).
  - Applies request timeouts via `AbortController`.
  - Supports external cancellation signals.
  - Performs bounded retries only for safe `GET` requests (`408/429/500/502/503/504`/network errors). Never retries `POST /api/contact`.
  - Handles offline states and non-JSON responses gracefully.
- **Static assets (`frontend/public/assets/`):**
  - `images/` — Profile photograph.
  - `certificates/` — All 7 public original certificates plus `thumbnails/` (WebP previews).
  - `projects/` — HealthLead AI thumbnail and self-contained read-only `railway-viewer.html`.
  - `resume/` — Reserved placeholder (original workbook & private draft certificates excluded).

### 2. Backend (`backend/`)
- **`app.ts`:** Pure Express application factory (no listening socket), enabling direct in-process integration testing.
- **`server.ts`:** Supports three modes:
  1. Standalone API (`npm run dev:backend` → port `5000`, `GET /api/health`)
  2. Combined dev/preview (`npm run dev` → port `3000` with Vite middleware for AI Studio preview)
  3. Production (`npm start` → compiled JS serving `dist/` and `/api/*`)
- **Middleware:**
  - `securityHeaders.ts` — `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `no-store` for dynamic API routes.
  - `cors.ts` — Explicit origin allowlist (`FRONTEND_URL`, `APP_URL`, `CORS_ORIGINS`, local dev origins, and live Vercel origin). Rejects disallowed `OPTIONS` preflight requests with `403`.
  - `rateLimiter.ts` — In-memory sliding-window limiter per IP and route group.
  - `errorHandler.ts` — Structured JSON `404` and error responses without leaking internal stack traces.
- **Static asset protection:** Missing files under `/assets/*` return HTTP `404 text/plain` (never HTML SPA fallback) so certificate downloads cannot be silently corrupted.

### 3. Shared Layer (`shared/`)
- `shared/types/api.ts` — Shared request/response interfaces.
- `shared/constants/projects.ts` — Approved project sync hosts, GitHub usernames, and certificate asset mappings.

### 4. Vercel Adapters (`api/`)
Thin serverless wrappers (`health.ts`, `contact.ts`, `project-sync.ts`, `assets-status.ts`, `github-profile.ts`) that enforce HTTP methods, set headers, and delegate directly to `backend/src/services/*` with **zero duplicated business logic**.

### 5. No Database Required
None of the portfolio features require persistent database storage. GitHub profile snapshots and project sync states use bounded in-memory caching on the server plus optional browser `localStorage` caching for offline resilience.
