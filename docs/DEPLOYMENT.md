# Deployment Guide

No automatic GitHub pushes or deployments are performed by this repository. Follow the steps below when you are ready to release.

---

## Option 1 — Primary Strategy: Vercel (Frontend + Serverless API)

This preserves the existing live URL: **https://hari-portfolio-umber.vercel.app**

### Configuration (`vercel.json`)
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build:frontend`
- **Output Directory:** `dist`
- **Serverless Functions:** `api/health.ts`, `api/contact.ts`, `api/project-sync.ts`, `api/assets-status.ts`, `api/github-profile.ts` (each delegates to shared code inside `backend/src/services/*`)
- **Asset Caching:** Long-term immutable cache for hashed JS/CSS; 24h cache with revalidation for images and PDFs.
- **Routing:** SPA fallback excludes `/api/`, `/assets/`, `/robots.txt`, and `/sitemap.xml` so missing assets never return corrupted HTML.

### Steps
1. Verify locally in Windows PowerShell:
   ```powershell
   npm run check
   ```
2. Push your reviewed commit to GitHub (`harig9/hari-portfolio`, branch `main`).
3. In Vercel Project Settings → **Environment Variables**, configure any optional variables:
   - `FORMSPREE_ENDPOINT` (server-side only)
   - `CONTACT_TO_EMAIL` (optional)
   - `VITE_RESUME_URL` (optional public PDF link; recommended if Drive sharing is restricted)
   - `GITHUB_TOKEN` (optional read-only token to avoid rate limits)
   - Keep `VITE_API_BASE_URL=/api` (default)
4. Trigger deployment on Vercel and verify:
   - `https://hari-portfolio-umber.vercel.app/`
   - `https://hari-portfolio-umber.vercel.app/api/health`
   - `https://hari-portfolio-umber.vercel.app/api/assets-status`

---

## Option 2 — Future Split Strategy: Frontend on Vercel + Backend on Render

### Backend on Render (Web Service)
- **Runtime:** Node 22+
- **Build Command:** `npm install && npm run build:backend`
- **Start Command:** `npm start` (runs `node backend/dist/backend/src/server.js`)
- **Health Check Path:** `/api/health`
- **Environment Variables on Render:**
  - `NODE_ENV=production`
  - `PORT=5000` (Render sets its own `PORT` automatically; the server respects it)
  - `FRONTEND_URL=https://hari-portfolio-umber.vercel.app`
  - `FORMSPREE_ENDPOINT` (optional)
  - `CONTACT_TO_EMAIL` (optional)
  - `GITHUB_TOKEN` (optional)

### Frontend on Vercel
- Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
- Redeploy the frontend so the browser sends API requests to Render with approved CORS origin headers.

---

## Pre-Deployment Checklist
- [ ] Google Drive resume link is set to *Anyone with the link → Viewer* (or replaced via `VITE_RESUME_URL`).
- [ ] HealthLead AI live deployment URL verified (currently returns HTTP `404` externally; portfolio handles it gracefully).
- [ ] `npm run check` passes with zero errors.
- [ ] No `.env` secrets, Excel workbooks, or private draft certificates exist in `frontend/public/` or `dist/`.
