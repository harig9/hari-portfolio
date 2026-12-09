# Architecture Documentation — Hari Portfolio

This document describes the frontend, backend, build pipeline, security boundaries, and deployment architecture of the **Guruvu Galla Hari** personal portfolio website.

---

## 1. High-Level Architecture

```text
                        ┌────────────────────────────────────┐
                        │       Browser (Desktop/Mobile)     │
                        │  index.html + css/style.css        │
                        │  js/script.js + src/*.ts           │
                        └───────┬──────────┬──────────┬──────┘
                                │          │          │
          Static Assets & SPA   │          │          │  Client-Side Public API
          (/, /assets/*)        │          │          │  (GET api.github.com)
                                ▼          │          ▼
               ┌────────────────────────┐  │   ┌───────────────────────┐
               │ Vercel CDN / Express   │  │   │  GitHub REST API v3   │
               │ (dist/ static output)  │  │   │  @harig9              │
               └────────────────────────┘  │   │  @guruvugallahari9    │
                                           │   └───────────────────────┘
                       /api/* JSON Routes  │
                                           ▼
              ┌───────────────────────────────────────────────┐
              │   Serverless Functions (Vercel) / Express     │
              │  ┌─────────────────────────────────────────┐  │
              │  │ POST /api/contact (api/contact.ts)      │  │──► Optional Formspree
              │  │  • Input & RFC email validation         │  │    (process.env secret)
              │  │  • 64 KB body limit & no-store headers  │  │
              │  └─────────────────────────────────────────┘  │
              │  ┌─────────────────────────────────────────┐  │
              │  │ GET /api/project-sync                   │  │──► Allowlisted live apps:
              │  │     (api/project-sync.ts)               │  │    • jobhub-pro.ai.studio
              │  │  • Strict project ID & host allowlist   │  │    • healthlead-ai.ai.studio
              │  │  • 5s probe timeout, 64 KB response cap │  │
              │  └─────────────────────────────────────────┘  │
              └───────────────────────────────────────────────┘
```

---

## 2. Frontend Module Breakdown

| File | Responsibility |
|---|---|
| `index.html` | Semantic HTML5 landmark structure (`header`, `main`, `section`, `footer`), Open Graph & Twitter metadata, inline SVG favicon, JSON-LD `Person` schema, and flash-free theme initializer. |
| `css/style.css` | Design tokens (`:root` and `html:not(.dark)`), glassmorphism surfaces, responsive grids, skill filters, project cards, learning journey dashboard & calendar, certificate modal viewer, dual GitHub cards, and mobile breakpoints (`375px`–`1440px+`). |
| `js/script.js` | Main application bootstrapper: theme toggle, rAF-throttled scroll spy, mobile navigation drawer, typing animation, `IntersectionObserver` scroll reveals, skills filter, on-demand `pdfjs-dist` lazy loader (`loadPdfJs`), certificate modal viewer (zoom/pages/fullscreen), dual GitHub REST API controller with `localStorage` caching, resume URL sanitization, contact form validation & submission, and runtime canonical metadata fallback. |
| `src/projectsSync.ts` | Renders **JobHub Pro** and **HealthLead AI** from `src/data/projectsRegistry.ts`, hydrates cached status from `localStorage`, queries `/api/project-sync`, deduplicates concurrent sync requests, auto-refreshes every 5 minutes and on tab focus, and manages the accessible Project Details modal. |
| `src/data/projectsRegistry.ts` | Strongly typed baseline definitions and approved host allowlist for both featured projects. |
| `src/learningJourney.ts` | Computes live KPIs (completed days, percentage, streak, remaining days), renders the interactive activity heatmap calendar, roadmap tracks, filterable timeline cards, Python syntax highlighter, copy-to-clipboard buttons, and fullscreen screenshot lightbox. |
| `src/data/learningJourney.ts` | Structured source of truth for daily Python learning challenge entries and AI Engineer roadmap categories. |

---

## 3. Dual-Runtime Backend Design (Local Express + Vercel Serverless)

Both API endpoints are written as **zero-external-import TypeScript modules** inside `api/` so Vercel compiles them natively as serverless functions while `server.ts` imports the exact same core handlers for local development and Node hosting:

- **`api/contact.ts` (`POST /api/contact`)**:
  - Exports `processContactSubmission(rawBody)` (reused directly by `server.ts`) and a default Vercel request handler.
  - Enforces `POST`-only method checks (`405`), a `64 KB` raw payload cap (`413`), strict field length bounds, and RFC-style email syntax validation (`400`).
  - Reads `FORMSPREE_ENDPOINT` exclusively from `process.env`, verifying exact `formspree.io` or `*.formspree.io` HTTPS hostname rules before making any outbound request.
  - If `FORMSPREE_ENDPOINT` is unset, returns HTTP `200` with `{ ok: false, unconfigured: true }` so the UI seamlessly displays pre-filled Email (`mailto:`) and WhatsApp delivery buttons.
  - Always sends `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`.
- **`api/project-sync.ts` (`GET /api/project-sync`)**:
  - Exports `isApprovedProjectId`, `syncProjectById`, `syncAllProjects` (reused by `server.ts`), and a default Vercel handler.
  - Only queries two strictly allowlisted HTTPS targets (`jobhub-pro.ai.studio`, `healthlead-ai.ai.studio`), rejecting any unknown `projectId` (`400`), non-GET methods (`405`), custom non-default ports, and oversized payloads (`> 64 KB`).
  - Uses a 15-second soft in-memory cache and 4-second force-refresh cooldown to avoid upstream rate spikes.
- **`server.ts`**:
  - Runs Express on `PORT` (default `3000`) with `x-powered-by` disabled and `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` headers on all responses.
  - Mounts Vite middleware in development and serves `dist/` in production.
  - Dynamically generates `/robots.txt` and `/sitemap.xml` using `APP_URL` or strictly validated non-localhost host headers, never interpolating untrusted headers or inventing domains.

---

## 4. Build & Asset Optimization Pipeline (`vite.config.ts`)

1. **Dynamic Code Splitting**: `pdfjs-dist` (`775 KB`) and `pdf.worker.min.mjs` are imported dynamically only when needed, keeping the initial entry JavaScript chunk at **160 KB**.
2. **Production Cleanup**: The `portfolio-build-finalize` Vite plugin strips unused raw upload copies (`dist/assets/aistudio/`) and internal text notes (`dist/assets/README.txt`) after bundling.
3. **Environment-Driven SEO Injection**: When `APP_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, or `VERCEL_URL` is provided at build time, the plugin injects `<link rel="canonical">`, `<meta property="og:url">`, absolute `og:image`/`twitter:image` URLs, `Sitemap:` in `dist/robots.txt`, and a valid `<urlset>` in `dist/sitemap.xml`. When unset locally, no placeholder domain is invented.

---

## 5. Security Boundaries

- **Zero Client-Side Secrets**: All private configuration (`FORMSPREE_ENDPOINT`) lives exclusively in server-side `process.env`.
- **Safe Output Encoding**: All dynamic strings from GitHub API responses, synced project metadata, and learning entries are HTML-escaped prior to DOM insertion, and all external URLs are restricted to `http:` / `https:`.
- **Path & Host Hardening**: Local asset URLs reject `..` and `\` traversal sequences; Google Drive download link generation requires exact `drive.google.com` / `*.drive.google.com` hostnames via `new URL()`.
