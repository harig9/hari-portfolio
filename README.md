# Guruvu Galla Hari — Personal Portfolio (Full-Stack Architecture)

Maintainable, separated full-stack portfolio built with **Vite + Vanilla ES6+/TypeScript** on the frontend and **Node.js + Express + TypeScript** on the backend, with thin **Vercel Serverless Function** adapters reusing the exact same backend services.

> **Live Portfolio:** https://hari-portfolio-umber.vercel.app  
> **GitHub:** https://github.com/harig9 · https://github.com/guruvugallahari9

---

## Project Structure

```text
portfolio/
├── frontend/                  # Browser UI, styles, scripts, API client, and public assets
│   ├── public/assets/
│   │   ├── images/            # Profile photos
│   │   ├── certificates/      # 7 public certificates + WebP thumbnails/
│   │   ├── projects/          # HealthLead AI thumbnail + self-contained Railway viewer
│   │   └── resume/            # Optional local resume folder (placeholder only)
│   ├── src/
│   │   ├── components/        # Certificate registry & binary download validator
│   │   ├── config/            # Public VITE_* environment config
│   │   ├── data/              # Portfolio projects & learning journey data
│   │   ├── scripts/           # Main interactive controller (theme, typing, modals, contact)
│   │   ├── sections/          # Projects sync & Learning Journey section controllers
│   │   ├── services/          # Centralized REST API client (apiClient.ts)
│   │   └── styles/            # Global responsive stylesheet (dark/light themes)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── .env.example
├── backend/                   # Express + TypeScript REST API
│   ├── src/
│   │   ├── config/            # Env vars, CORS origins, safe repo paths
│   │   ├── controllers/       # Route handlers
│   │   ├── middleware/        # Security headers, restricted CORS, rate limiter, error handler
│   │   ├── routes/            # Express /api router
│   │   ├── services/          # Contact, project sync, GitHub proxy, assets status
│   │   ├── utils/             # Bounded fetch reader, URL checks, XML escape
│   │   ├── validators/        # Strict payload & allowlist validation
│   │   ├── app.ts             # Reusable Express app factory
│   │   └── server.ts          # Server entrypoint (standalone :5000 or preview :3000)
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── api/                       # Thin Vercel serverless adapters reusing backend services
├── shared/                    # Shared TypeScript types & approved target constants
├── tests/                     # Frontend, backend, and API integration tests (node:test)
├── docs/                      # Architecture, API, environment, deployment, testing, migration docs
├── package.json               # Root scripts for development, build, testing, and checks
├── tsconfig.json
├── vercel.json
└── .gitignore
```

---

## Quick Start (Windows PowerShell)

### 1. Install Dependencies
```powershell
npm install
```

### 2. Optional Environment Setup
Copy the environment templates only if you want to customize API URLs, Formspree contact delivery, resume URL, or a GitHub token:
```powershell
Copy-Item frontend/.env.example frontend/.env.local
Copy-Item backend/.env.example backend/.env
```
The site runs locally out of the box even without creating `.env` files.

### 3. Run Locally

**Option A — Run Backend and Frontend Separately (Recommended for Full-Stack Development)**

Terminal 1 (Backend API on `http://localhost:5000`):
```powershell
npm run dev:backend
```
Check health: open `http://localhost:5000/api/health`

Terminal 2 (Frontend on `http://localhost:5173`, proxying `/api` to port `5000`):
```powershell
npm run dev:frontend
```

**Option B — Single Server (AI Studio / Combined Preview on `http://localhost:3000`)**
```powershell
npm run dev
```

---

## Available Root Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Starts combined Express + Vite preview server on port `3000` |
| `npm run dev:frontend` | Starts Vite frontend dev server on `http://localhost:5173` |
| `npm run dev:backend` | Starts standalone Express API on `http://localhost:5000` |
| `npm run build` | Builds frontend (`dist/`) and compiles backend (`backend/dist/`) |
| `npm run build:frontend` | Builds frontend production bundle to `dist/` |
| `npm run build:backend` | Compiles backend TypeScript to `backend/dist/` |
| `npm run lint` | Runs TypeScript check (`tsc --noEmit`) |
| `npm run typecheck` | Typechecks root and `backend/tsconfig.json` |
| `npm run test` | Runs frontend, backend, and API integration tests |
| `npm run check` | Runs `typecheck`, `test`, and `build` |
| `npm start` | Starts compiled production server (`node backend/dist/backend/src/server.js`) |

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Environment Setup](docs/ENVIRONMENT_SETUP.md)
- [Deployment Guide (Vercel & Render)](docs/DEPLOYMENT.md)
- [Testing Report](docs/TESTING_REPORT.md)
- [Migration Report](docs/MIGRATION_REPORT.md)

## Troubleshooting

- **Port already in use:** Stop the previous terminal (`Ctrl+C`) or set `$env:PORT=5050; npm run dev:backend`.
- **Contact form shows Email/WhatsApp fallback:** `FORMSPREE_ENDPOINT` is optional and unset; configure it in `backend/.env` or Vercel environment variables to enable direct server-side email delivery.
- **GitHub cards show rate-limit warning:** Unauthenticated requests share GitHub's hourly IP limit. Add an optional read-only `GITHUB_TOKEN` in `backend/.env` or wait for the reset window.
- **Resume link returns HTTP 401:** Confirm your Google Drive resume file sharing is set to *Anyone with the link → Viewer*, or override `VITE_RESUME_URL`.
