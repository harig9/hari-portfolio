# Testing Report (Post-Refactor Verification)

**Date:** 2026-12-23  
**Runtime:** Node `v22.24.0` · TypeScript `7.0.2` · Vite `8.4.0` · Playwright Chromium

---

## 1. Automated Test Suite (`npm run check`)

| Check | Result | Details |
|---|---|---|
| TypeScript (`tsc --noEmit`) | **PASS** | 0 errors across root, `frontend/`, `backend/`, `api/`, `shared/`, `tests/` |
| Backend TypeScript (`tsc -p backend/tsconfig.json --noEmit`) | **PASS** | 0 errors in strict NodeNext ESM mode |
| Unit & Integration Tests (`npm run test`) | **PASS** | **23 / 23 passed**, 0 failed across 5 suites (`4.46s`) |
| Production Frontend Build (`npm run build:frontend`) | **PASS** | Built to `dist/` in `544ms` |
| Production Backend Build (`npm run build:backend`) | **PASS** | Emitted `backend/dist/backend/src/server.js` |

### Test Suites Executed
1. **Backend Middleware & Security Utils (`tests/backend/middleware.test.ts`):** 4/4 passed — private/loopback blocking, approved HTTPS URL validation, restricted CORS allowlist (`204` allowed / `403` blocked), sliding-window rate limiter (`429` + `Retry-After`).
2. **Backend Validators (`tests/backend/validators.test.ts`):** 4/4 passed — email validation, Formspree HTTPS host check, contact payload lengths & malformed JSON handling, approved project IDs & GitHub usernames.
3. **Frontend API Client (`tests/frontend/apiClient.test.ts`):** 3/3 passed — default `/api` base URL, safe `GET` retry recovery on `502`, no retry on `POST /api/contact`.
4. **Certificate Registry & Assets (`tests/frontend/certificates.test.ts`):** 3/3 passed — exact 7 public certificates, zero duplicate IDs, every file and thumbnail exists with valid magic bytes, HTML fallback rejection.
5. **Full-Stack API Integration (`tests/integration/api.test.ts`):** 9/9 passed — `/api/health`, `/api/assets-status`, invalid project ID `400`, invalid GitHub username `400`, invalid contact payload `400`, malformed JSON `400`, unknown API route `404 JSON`, missing `.pdf` asset `404 text/plain`, valid PDF binary bytes (`%PDF-`) with `Accept-Ranges: bytes`.

---

## 2. Compiled Backend & Live Preview Checks

- **Compiled backend (`backend/dist/backend/src/app.js`):** Verified in-process on ephemeral port serving `GET /api/health` (`ok: true`, `status: "healthy"`), `GET /` (`200`), and `GET /assets/images/profile.jpg` (`200 image/jpeg`).
- **Asset hygiene (`dist/` & `frontend/public/`):** Zero `aistudio/` folder, zero `README.txt`, zero `.gitkeep`, zero Excel workbooks (`.xlsx`/`.xls`/`.xlsm`), zero unpublished draft certificate identifiers across `dist`, `frontend`, `backend`, `shared`, `api`, and `tests`.
- **Live port `3000` API endpoints:**
  - `GET /api/health` → `200`
  - `GET /api/assets-status` → `200` (`photo: true`, all 7 certs & thumbnails `true`, `railwayViewer: true`)
  - `GET /api/project-sync?projectId=bad` → `400`
  - `GET /api/github-profile?username=evil` → `400`
  - `POST /api/contact` (invalid payload) → `400`

---

## 3. Browser Testing (Headless Chromium)

| Viewport | `scrollWidth` / `innerWidth` | Horizontal Overflow | Missing Sections | Cert Thumbnails | Profile Photos | Page Errors |
|---|---:|---|---|---|---|---:|
| `360×800` | `360 / 360` | **No** | `0` | `7 / 7` | `2 / 2` | `0` |
| `390×844` | `390 / 390` | **No** | `0` | `7 / 7` | `2 / 2` | `0` |
| `768×1024` | `768 / 768` | **No** | `0` | `7 / 7` | `2 / 2` | `0` |
| `1366×768` | `1366 / 1366` | **No** | `0` | `7 / 7` | `2 / 2` | `0` |
| `1920×1080` | `1920 / 1920` | **No** | `0` | `7 / 7` | `2 / 2` | `0` |

- **Theme Toggle:** Verified dark → light switch (`darkBefore: true`, `darkAfter: false`).
- **HealthLead AI Thumbnail:** Loaded cleanly (`1376×768`).
- **Railway Excel Dashboard:** Opens inside read-only sandboxed iframe (`sandbox="allow-scripts"`), image loaded (`3372×4740`), `0` links, `0` inputs, closes with `Escape`.
- **EDU TANTR Certificate:** Opens 2-page PDF preview (`eduPages: 2`), downloads `340,914` bytes with **exact SHA-256 match** against `frontend/public/assets/certificates/full-stack-certificate.pdf`.
- **GitHub Proxy Rate Limit Observed:** In this shared headless container IP, `GET /api/github-profile` returned structured HTTP `429` JSON (no crash, `pageErrors: []`).

---

## 4. Items Marked `NOT TESTED` or Externally Blocked

- **Valid `POST /api/contact` email delivery:** **NOT TESTED** in this refactor pass to avoid sending duplicate test emails to the live configured Formspree inbox (previously verified `200 OK` prior to refactoring; validation & error paths are tested).
- **Separate Render cloud deployment:** **NOT TESTED** (not deployed per instructions).
- **Live Vercel deployment post-refactor:** **NOT TESTED** (no push or deploy performed per instructions).
- **Standalone simultaneous `dev:frontend` (5173) + `dev:backend` (5000) browser session:** **NOT TESTED** in Playwright (verified Vite proxy config and standalone Express app factory).
- **External Google Drive Resume link:** Previously confirmed returning HTTP `401` (requires sharing permission update in Google Drive).
- **External HealthLead AI live URL:** Previously confirmed returning HTTP `404` externally.
