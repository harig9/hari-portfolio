# Deployment Guide — GitHub Release & Vercel Production

This guide covers repository connection checks, pushing to GitHub after approval, and deploying cleanly to Vercel without breaking any existing live deployment.

---

## 1. Repository Check Before Pushing (Avoid Duplicates)

As of December 8, 2026:

- **Existing Repository**: [`harig9/hari-portfolio`](https://github.com/harig9/hari-portfolio) already exists on GitHub (`main` branch) and is connected to the live Vercel deployment at [`https://hari-portfolio-umber.vercel.app`](https://hari-portfolio-umber.vercel.app).
- **Target Release Repository**: `guruvugallahari9/hari-portfolio` currently does **not** exist (`HTTP 404`).
- **Local Workspace**: Not yet initialized as a Git repository (no `.git` folder or remote configured).

### Choose One Path Before Pushing

- **Option A — Publish to `guruvugallahari9/hari-portfolio` (New Repository on Second Account)**:
  1. Create an empty repository named `hari-portfolio` under `@guruvugallahari9` on GitHub (do **not** add an initial README or `.gitignore`).
  2. Run:
     ```bash
     git init -b main
     git add .
     git status   # Confirm .env*, node_modules/, dist/, .aistudio/, public/assets/aistudio/ are excluded
     git commit -m "chore: prepare production-ready portfolio release"
     git remote add origin https://github.com/guruvugallahari9/hari-portfolio.git
     git push -u origin main
     ```
- **Option B — Update Existing `harig9/hari-portfolio` (Preserves Existing Vercel Project)**:
  ```bash
  git init -b main
  git remote add origin https://github.com/harig9/hari-portfolio.git
  git fetch origin main
  git add .
  git commit -m "chore: release audit, SEO & performance optimization, and documentation"
  git push origin main
  ```

---

## 2. Vercel Deployment Configuration

`vercel.json` is pre-configured for zero-friction deployment:

| Vercel Setting | Value |
|---|---|
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Serverless API Routes** | `api/contact.ts`, `api/project-sync.ts` (auto-detected by Vercel) |

### Routing & Caching Rules (`vercel.json`)

- **SPA Refresh Fallback**: All non-API, non-asset routes rewrite cleanly to `/index.html` while preserving `/api/*`, `/assets/*`, `/robots.txt`, and `/sitemap.xml` (preventing `404` errors on page refreshes).
- **Security Headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` applied globally.
- **Asset Caching**: Immutable 1-year caching for fingerprinted JS/CSS bundles and 24-hour stale-while-revalidate caching for static images and certificate PDFs.

---

## 3. Environment Variables (All Optional)

The site builds and runs with **zero mandatory environment variables**. Optionally configure any of the following in **Vercel Dashboard → Project Settings → Environment Variables**:

| Variable | Scope | Purpose |
|---|---|---|
| `FORMSPREE_ENDPOINT` | Server-only (Secret) | Full Formspree endpoint URL (`https://formspree.io/f/...`). Never expose with `VITE_`. When unset, the contact form offers pre-filled Email & WhatsApp options. |
| `CONTACT_TO_EMAIL` | Server-only | Optional recipient metadata (`g.hari9705@gmail.com`) sent alongside Formspree submissions. |
| `VITE_RESUME_URL` | Client (Public) | Optional override for the public resume URL. Defaults to the configured Google Drive resume URL in `js/script.js`. |
| `APP_URL` | Build / Server | Optional custom canonical domain. On Vercel, `VERCEL_PROJECT_PRODUCTION_URL` is automatically detected to populate `<link rel="canonical">`, `og:url`, `robots.txt`, and `sitemap.xml`. |

---

## 4. Pre-Deployment & Post-Deployment Checklist

1. **Google Drive Resume Access**: Open your resume file in Google Drive → **Share** → **General access** → change from *Restricted* to **Anyone with the link (Viewer)** so visitors can open and download it without signing into Google.
2. **Verify Local Build**: Run `npm run lint && npm run build` and confirm exit code `0`.
3. **Post-Deploy Checks on Vercel URL**:
   - Visit `/`, `/#projects`, `/#certifications`, and `/#github` and confirm zero browser console errors.
   - Verify `GET /api/project-sync` returns HTTP `200` with both **JobHub Pro** and **HealthLead AI** online.
   - Verify `/robots.txt` and `/sitemap.xml` reference your real Vercel production domain.
   - Open both EDU TANTR and Simplilearn certificates and confirm PDF downloads succeed.
   - Submit a test inquiry in the Contact section (or verify Email/WhatsApp fallback buttons when `FORMSPREE_ENDPOINT` is not set).
