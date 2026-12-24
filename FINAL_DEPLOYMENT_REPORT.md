# Final Pre-Deployment Audit Report

**Developer:** Guruvu Galla Hari  
**Repository:** `hari-portfolio`  
**Existing Live URL:** `https://hari-portfolio-umber.vercel.app/`  
**Audit Date:** 2026-12-23  
**Deployment Verdict:** **Conditional Go** — Ready for GitHub sync and Vercel deployment once the Google Drive resume sharing permission is updated to public view (see *Remaining Issues*).  
**Release Action Taken:** None (no push to GitHub and no deployment performed, per instructions).

---

## 1. Errors Identified

1. **Unpublished draft certificate metadata present in public source (`js/certificates.js`)**
   - Although tree-shaken out of `dist/` and excluded from the UI and `public/`, an unused `PRIVATE_DRAFT_CERTIFICATES` export remained inside `js/certificates.js` (visible in dev mode and if pushed to a public repository).
2. **Horizontal overflow at `360×800` mobile viewport (`css/style.css`)**
   - `document.documentElement.scrollWidth` was `370px` against `innerWidth: 360px` (`+10px` overflow) solely at `360px`.
   - Root cause: `.github-card` used `display: grid` without `grid-template-columns: minmax(0, 1fr)` / `min-width: 0` and retained `1.75rem` horizontal padding on narrow screens, pushing both GitHub profile cards to `right: 370px`.
3. **External Resume Google Drive link returns HTTP `401` (Action Required)**
   - `https://drive.google.com/file/d/1fkflY9KBlTm7MKV8RIVVqAjuKJn2Kfg3/view` returned HTTP `401`, and the direct download URL redirected to Google Sign-In.
4. **External HealthLead AI live demo returns HTTP `404` (External)**
   - `https://healthlead-ai.ai.studio/` returned HTTP `404`. The portfolio's `/api/project-sync` route reports it cleanly as offline and handles the state gracefully without breaking the UI.
5. **External GitHub API unauthenticated rate limiting (`403`) in headless test container**
   - In the final headless run from the shared container IP, the 4 unauthenticated requests to `api.github.com` (`harig9` and `guruvugallahari9` user/repos) returned `403`. Earlier runs succeeded and cached/rendered profile content properly; visitors on normal residential IPs are unaffected unless hitting GitHub's 60 req/hr unauthenticated limit.
6. **External URL verification notes**
   - LinkedIn profile (`https://www.linkedin.com/in/guruvu-galla-hari/`) returned HTTP `999` (standard LinkedIn automated-client block).
   - Authenticated AI Studio preview/shared URLs could not be fetched unauthenticated via `curl` (`302` auth gate / `404`).
   - `/api/assets-status` exists only in the Express `server.ts` server, not as a Vercel serverless function; confirmed via grep that the frontend does **not** call `/api/assets-status`, so it causes zero errors on Vercel.
7. **Harmless browser warning**
   - One console warning from the sandboxed Railway viewer iframe: `"Allow attribute will take precedence over 'allowfullscreen'."`

---

## 2. Errors Fixed

1. **Removed unpublished draft certificate metadata from `js/certificates.js`**
   - Deleted the unused `PRIVATE_DRAFT_CERTIFICATES` export and updated the header comment to document only the 7 public certificates.
   - Re-verified with a full grep across `dist/`, `public/`, `js/`, `src/`, `index.html`, `server.ts`, and `api/` → **0 matches** for unpublished draft identifiers or filenames.
2. **Eliminated `360×800` horizontal overflow in `css/style.css`**
   - Added `grid-template-columns: minmax(0, 1fr)` and `min-width: 0` to `.github-card` and `.github-profiles-stack`.
   - Added `min-width: 0` to `.github-stat-box` and replaced `flex-shrink: 0` with `min-width: 0` on `.github-card-actions`.
   - Added `@media (max-width: 480px)` padding adjustments (`.github-card { padding: 1.15rem; gap: 1.2rem; }` and `.github-stat-box { padding: 0.75rem; }`).
   - Re-verified at `360×800`: `scrollWidth: 360`, `innerWidth: 360`, **`overflow: false`** (`githubCardRight: 340`, `githubCardWidth: 320`).
3. **Prior session fixes verified intact**
   - Certificate preview & download reliability: 5 Ghostscript-generated WebP thumbnails (`public/assets/certificates/thumbnails/`) + 2 original image certificates, eager card thumbnail rendering, proxy-friendly GET requests with transient retry/backoff, HTML-fallback blocking, and strict MIME/magic-byte validation.
   - Railway viewer modal: read-only sandboxed iframe (`sandbox="allow-scripts"`), fullscreen toggle stability, mobile toolbar fit, Escape close, and `.btn[hidden] { display: none; }` fix.

---

## 3. Remaining Issues / User Action Items

- **Google Drive Resume Link (Blocker for Resume Downloads):** Update sharing permissions on the configured Google Drive resume file to *"Anyone with the link → Viewer"*, or set `VITE_RESUME_URL` in Vercel to a publicly accessible PDF URL.
- **HealthLead AI Live Deployment (Optional):** `https://healthlead-ai.ai.studio/` currently returns HTTP `404`. Verify or redeploy it if you want visitors to launch the live demo (the portfolio gracefully displays it as offline meanwhile).
- **Synthetic Contact Form Test Disclosure:** During earlier backend API validation, `POST /api/contact` was invoked once with a synthetic `"Audit Test"` payload; because `FORMSPREE_ENDPOINT` is configured in this environment, Formspree accepted and forwarded that single test submission (`200 OK`). No further valid submissions were sent.
- **External Authenticated Previews:** Unauthenticated `curl` cannot fetch AI Studio's auth-gated dev preview URL; verify the live Vercel deployment URL directly after deploying.

---

## 4. Files Modified (This Audit Pass)

- `/js/certificates.js` — Removed unused `PRIVATE_DRAFT_CERTIFICATES` block and updated file comment.
- `/css/style.css` — Fixed `360px` horizontal overflow in `.github-card`, `.github-profiles-stack`, `.github-stat-box`, and `.github-card-actions`.
- `/FINAL_DEPLOYMENT_REPORT.md` — Created this pre-deployment report.

---

## 5. Testing Results

### Build, Type Check & Dependency Security
- **`npm run build` (`vite build`):** Passed.
- **`npm run lint` (`tsc --noEmit`):** Passed (0 errors).
- **`bun audit`:** `0 vulnerabilities found (checked 184 packages)`.
- **Build Artifact Hygiene (`dist/` & `public/`):**
  - Unpublished draft certificate references across source & build: **None (`0` hits)**.
  - Excel workbooks (`.xlsx`, `.xls`, `.xlsm`) in `public/` or `dist/`: **None (`0` files)**.
  - `dist/assets/aistudio/` folder: **Absent (excluded by Vite build)**.
  - Hardcoded API keys/secrets in `dist/`: **None**.

### Portfolio Sections (Verified in Headless Chromium)
All 12 sections verified present and functional:
1. Home & Hero (`Guruvu Galla Hari`, original photo, typing animation, CTA buttons)
2. About Me
3. Technical Skills
4. Education
5. Experience (2 entries: Neo Meta Labs, EDU TANTR)
6. Projects (4 featured: JobHub Pro, HealthLead AI, SHDC BCA Connect, Indian Railway Data Analytics)
7. Railway Excel Dashboard
8. Learning Journey (3 cards)
9. Certifications (exact 7 public certificates)
10. GitHub Profiles (`harig9` and `guruvugallahari9`)
11. Resume (4 resume CTA buttons; see external Google Drive `401` note above)
12. Contact Form (client-side validation verified; server validation `400` and Formspree delivery `200` verified earlier)

### Responsive Verification (Post-Fix, Headless Chromium)

| Viewport | `scrollWidth` | `innerWidth` | Horizontal Overflow | Cert Cards / Thumbnails OK | Page Errors | Local HTTP >= 400 |
|---|---:|---:|---|---|---:|---:|
| `360×800` | `360` | `360` | **No (`false`)** | `7 / 7` | `0` | `0` |
| `390×844` | `390` | `390` | **No (`false`)** | `7 / 7` | `0` | `0` |
| `768×1024` | `768` | `768` | **No (`false`)** | `7 / 7` | `0` | `0` |
| `1366×768` | `1366` | `1366` | **No (`false`)** | `7 / 7` | `0` | `0` |
| `1920×1080` | `1920` | `1920` | **No (`false`)** | `7 / 7` | `0` | `0` |

- **Images:** All 7 certificate card thumbnails loaded (`complete: true, naturalWidth > 0`). `/assets/healthlead-ai-thumbnail.jpg` loaded cleanly on scroll (`1376×768`). Both GitHub avatars returned HTTP `200` (`460×460` confirmed in browser for `harig9`, `200 image/jpeg 20060 bytes` confirmed via `curl` for `guruvugallahari9`). The sole empty `<img>` in the closed DOM is `#shot-modal-img`, populated dynamically only when opening a Learning Journey screenshot modal.
- **Load Performance (initial audit baseline):** `DOMContentLoaded` `788–1203 ms`, `load` `842–1283 ms`, initial transfer `~72 KB` (before lazy media).
- **Theme Toggle:** Verified dark → light toggle works cleanly.

### Public Certificates Verification (All 7)

| ID | Card Thumbnail | Preview Modal | Pages | Download Bytes | Exact SHA-256 Match |
|---|---|---|---:|---:|---|
| `edu-tantr-fswd` | OK | OK | `2` | `340,914` | **Yes** |
| `simplilearn-java-oops` | OK | OK | `1` | `1,005,360` | **Yes** |
| `reliance-python-programming` | OK | OK | `1` | `554,182` | **Yes** |
| `outskill-ai-orchestrator` | OK | OK | `1` | `223,219` | **Yes** |
| `lfv-application-screening` | OK | OK | `1` | `59,824` | **Yes** |
| `iitg-product-matters-6` | OK | OK | `1` | `294,468` | **Yes** |
| `brainic-career-guidance` | OK | OK | `1` | `626,866` | **Yes** |

- All 7 certificates tested with zoom (`125%`), fullscreen toggle, Escape close, and exact binary SHA-256 download match (earlier full pass + post-fix re-verification on `js/certificates.js`).

### Railway Excel Dashboard Verification
- Present **only** on `indian-railway-analytics`.
- Read-only iframe sandboxed (`sandbox="allow-scripts"`), `0` links, `0` inputs, no edit/download controls.
- Viewer image loaded (`3372×4740`), toolbar controls (`−`, `+`, `Fit`, `Width`, `Fullscreen`), zoom, Escape close, and modal viewport fit verified earlier across all 5 viewports.
- Original Excel workbook is **not** present anywhere in `public/` or `dist/`.

### Backend API & External Link Verification
- `GET /api/assets-status` → `200` (local Express only; unused by frontend on Vercel).
- `GET /api/project-sync?projectId=all` → `200` (`jobhub-pro` online `200`, `healthlead-ai` offline `404`).
- `GET /api/project-sync?projectId=invalid` → `400`.
- `POST /api/contact` (invalid payload) → `400`; (valid payload, tested once earlier) → `200`.
- `GET /assets/does-not-exist.pdf` → `404 text/plain` (no HTML SPA fallback).
- External URLs via `curl`:
  - `https://github.com/harig9` → `200`
  - `https://github.com/guruvugallahari9` → `200`
  - `https://jobhub-pro.ai.studio/` → `200`
  - `https://healthlead-ai.ai.studio/` → `404`
  - `https://verification.givemycertificate.com/v/2c1f016e-c208-4456-948b-75d712ab7cf0` → `200`
  - `https://hari-portfolio-umber.vercel.app/` → `200`
  - `https://www.linkedin.com/in/guruvu-galla-hari/` → `999` (bot protection)
  - `https://drive.google.com/file/d/1fkflY9KBlTm7MKV8RIVVqAjuKJn2Kfg3/view` → **`401`**

### Vercel Compatibility
- `vercel.json` is valid (`framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, security headers, static caching rules, SPA rewrite excluding `api/|assets/|robots.txt|sitemap.xml`).
- `api/contact.ts` and `api/project-sync.ts` use standard Vercel serverless handler signatures with method guards (`405`), input validation, and no exposed secrets.

---

## 6. Deployment Readiness

**Status:** **Conditional Go**  
The codebase, assets, responsive layout (`360px`–`1920px`), certificate previews/downloads, read-only Railway dashboard, security hygiene, TypeScript checks, and production build are all ready for release. Update the Google Drive resume sharing permission to public view before pushing/deploying so visitors can view and download your resume without hitting HTTP `401`.

---

## 7. Environment Variables (from `.env.example`)

All variables below are **optional**; the portfolio builds and runs without any secrets configured. No values are included in this report.

| Variable | Purpose | Required |
|---|---|---|
| `APP_URL` | Canonical production URL (Vercel sets `VERCEL_PROJECT_PRODUCTION_URL` automatically). | No |
| `VITE_RESUME_URL` | Public Google Drive or hosted PDF resume URL. | No |
| `FORMSPREE_ENDPOINT` | Server-side Formspree endpoint for contact form email delivery (kept private on server/Vercel function). Falls back to pre-filled Email & WhatsApp buttons when unset. | No |
| `CONTACT_TO_EMAIL` | Optional recipient email metadata for Formspree submissions. | No |
