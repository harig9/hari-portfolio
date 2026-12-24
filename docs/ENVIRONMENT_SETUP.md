# Environment Setup Guide

All environment variables are **optional** for local development. Never commit real `.env` files or paste secret tokens into `frontend/` files.

---

## 1. How Environment Variables Work

- **`frontend/.env.local`** — Only variables starting with `VITE_` are exposed to the browser bundle. **Never** put passwords, API keys, or Formspree endpoints here.
- **`backend/.env`** — Server-only configuration. Values stay private inside Node.js / Express and never enter the browser bundle.

---

## 2. Frontend Variables (`frontend/.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Base URL used by `apiClient.ts`. Keep `/api` for Vercel same-origin and Vite dev proxy. Set to `https://your-backend.onrender.com/api` if hosting the backend separately. |
| `VITE_RESUME_URL` | `""` | Optional public PDF or Google Drive link for resume viewing/downloading. |
| `VITE_BACKEND_PROXY_TARGET` | `http://localhost:5000` | Dev-only Vite proxy target for `/api/*` requests. |

### Setup (Windows PowerShell)
```powershell
Copy-Item frontend/.env.example frontend/.env.local
```

---

## 3. Backend Variables (`backend/.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | Port for standalone Express server (`npm run dev` defaults to `3000`). |
| `NODE_ENV` | `development` | Set to `production` in production deployments. |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin when frontend runs on a separate domain/port. |
| `CORS_ORIGINS` | unset | Optional comma-separated list of additional approved CORS origins. |
| `APP_URL` | `""` | Optional canonical site URL used for `robots.txt` and `sitemap.xml`. |
| `FORMSPREE_ENDPOINT` | `""` | Optional server-side Formspree HTTPS endpoint (`https://formspree.io/f/...`). |
| `CONTACT_TO_EMAIL` | `""` | Optional recipient email metadata sent to Formspree. |
| `VITE_RESUME_URL` | `""` | Optional public resume URL returned by `/api/assets-status`. |
| `GITHUB_TOKEN` | `""` | Optional read-only GitHub token to increase API rate limits from 60/hr to 5,000/hr. |
| `REQUEST_TIMEOUT_MS` | `9000` | Outbound fetch timeout in milliseconds. |

### Setup (Windows PowerShell)
```powershell
Copy-Item backend/.env.example backend/.env
```

---

## 4. Security Reminders
- Keep `.env` and `.env.local` out of Git (`.gitignore` already excludes them while keeping `*.env.example` tracked).
- Do not prefix private credentials with `VITE_`.
- Rotate any token immediately if it is ever pasted into a public repository or screenshot.
