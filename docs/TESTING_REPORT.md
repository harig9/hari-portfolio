# Testing Report — Hari Portfolio

**Test Execution Date**: December 8, 2026  
**Runtime Environment**: Node.js `v22`, Vite `8.3.0`, Express `4.21.2`, Headless Chromium (`playwright-core`)  
**Target Under Test**: Local production-equivalent Express server (`http://localhost:3000`), compiled `dist/` bundle, and direct Vercel serverless handler invocations.

---

## 1. Summary Matrix

| Category | Check | Result | Notes |
|---|---|---|---|
| **TypeScript** | `npm run lint` (`tsc --noEmit`) | **PASS** | `0` errors across `api/`, `src/`, `server.ts`, `vite.config.ts` |
| **JS Syntax** | `node --check js/script.js` | **PASS** | Valid ES module syntax |
| **Production Build** | `npm run build` (`vite build`) | **PASS** | Clean `dist/` output; `pdfjs-dist` code-split lazily |
| **Browser Console** | Headless Chromium console & runtime errors | **PASS** | `0` console errors, `0` uncaught `pageerror` events |
| **Network Requests** | Asset & API HTTP responses on page load | **PASS** | `0` failed requests (`status >= 400`) |
| **Responsive Layout** | `375px`, `768px`, `1440px` horizontal overflow | **PASS** | `375/375`, `768/768`, `1440/1440` (`0px` overflow) |
| **Navigation & Drawer** | All 9 desktop links + mobile drawer open/close | **PASS** | All 10 content sections reachable; Escape closes drawer |
| **Theme Toggle** | Dark → Light → Dark switching | **PASS** | `html.dark` toggled and labels updated cleanly |
| **Skills Filter** | Category filtering (`Frontend` vs `All`) | **PASS** | Filtered to 1 visible / 5 hidden cards, restored cleanly |
| **Projects & Live Sync** | `/api/project-sync` + Project Details modal | **PASS** | Both **JobHub Pro** & **HealthLead AI** verified **Online** (`HTTP 200`); modal opens/closes with `body.modal-open` |
| **Certifications** | Lazy PDF.js canvas + PNG preview + viewer modal | **PASS** | 2 EDU TANTR PDF canvas pages rendered; Simplilearn PNG loaded; modal opened & closed with Escape |
| **Dual GitHub Profiles** | Live GitHub API for `@harig9` & `@guruvugallahari9` | **PASS** | Both cards hydrated live with real avatars, stats, and repos |
| **Resume Actions** | `view` & `download` link generation | **PASS** | Direct Google Drive view & `export=download` hrefs bound *(see limitation below)* |
| **Contact Form & API** | Client validation + `/api/contact` serverless tests | **PASS** | Client catches 4 empty fields; API enforces `400`, `413`, `405`, `Cache-Control: no-store`, and unconfigured fallback |
| **Security & Dependencies** | `bun audit` + secret scan + header injection PoC | **PASS** | `0` vulnerabilities (184 packages); `0` hardcoded secrets; crafted `X-Forwarded-Host` rejected |

---

## 2. Production Build & Asset Metrics

| Artifact | Size | Verification |
|---|---|---|
| `dist/index.html` | `72 KB` | Zero invented canonical domains; valid JSON-LD |
| `dist/assets/index-*.js` (initial entry) | `160 KB` | Reduced from ~928 KB via dynamic PDF.js import |
| `dist/assets/pdf-*.js` (lazy chunk) | `775 KB` | Loaded only when viewing/approaching Certifications |
| `dist/assets/index-*.css` | `79 KB` | Clean dark/light tokens, zero dead legacy rules |
| `dist/assets/healthlead-ai-thumbnail.jpg` | `129 KB` | Optimized from 622 KB (progressive JPEG, 1376×768) |
| `dist/assets/profile.jpg` | `238 KB` | Uncropped original portrait (`1208×1756`) |
| `dist/assets/full-stack-certificate.pdf` | `333 KB` | Original 2-page EDU TANTR certificate |
| `dist/assets/java-certificate.pdf` | `982 KB` | Original Simplilearn SkillUp certificate (`8391445`) |
| `dist/assets/java-certificate.png` | `467 KB` | Original Simplilearn PNG preview (`2341×1655`) |
| `dist/assets/aistudio/` & `README.txt` | Removed | Verified absent from `dist/` |

---

## 3. Issues Caught & Fixed During Testing

1. **Invented Third-Party Canonical Domain**: Verified `https://hari-portfolio.vercel.app/` belonged to an unrelated site, while the developer's real deployment is `https://hari-portfolio-umber.vercel.app/`. Removed hardcoded `hari-portfolio.vercel.app` from `index.html`, `vite.config.ts`, `server.ts`, `public/robots.txt`, and `public/sitemap.xml` so canonical URLs come exclusively from real deployment metadata.
2. **3px Horizontal Overflow at `375px`**: Headless Chromium caught `scrollWidth: 378` vs `innerWidth: 375` inside `#contact` due to `.has-tooltip::after` extending past the right edge of the Copy button. Fixed by adding `visibility: hidden` by default and hiding hover tooltips on `@media (max-width: 640px)`. Re-test confirmed `375 / 375` (`hasHorizontalOverflow: false`).
3. **Cold Project Sync Premature Timeout**: On initial cold checks, `src/projectsSync.ts`'s 9s client timeout aborted `/api/project-sync` before external probes completed, momentarily showing "Unable to verify". Raised client timeout to `15s` and tightened per-probe server timeout to `5s`. Re-test confirmed both projects resolve to **Online** (`2/2`).

---

## 4. Backend & Serverless Handler Verification

Direct invocations of `api/contact.ts` and `api/project-sync.ts` plus live `curl` checks against Express (`http://localhost:3000`):

- `GET /api/contact` → `HTTP 405 Method Not Allowed`
- `POST /api/contact` with invalid fields → `HTTP 400 Bad Request`
- `POST /api/contact` with 70 KB raw string payload → `HTTP 413 Payload Too Large`
- `POST /api/contact` with unset `FORMSPREE_ENDPOINT` → `HTTP 200` (`{ ok: false, unconfigured: true }`)
- `POST /api/contact` with lookalike domain (`https://evilformspree.io/f/<test-id>`) → Blocked safely with zero outbound request (`unconfigured: true`)
- `GET /api/project-sync` → `HTTP 200` (`jobhub-pro: online`, `healthlead-ai: online`)
- `GET /api/project-sync?projectId=unapproved-id` → `HTTP 400 Bad Request`
- `POST /api/project-sync` → `HTTP 405 Method Not Allowed`
- `GET /sitemap.xml` with `X-Forwarded-Host: evil.com"><script>alert(1)</script>` and `X-Forwarded-Proto: javascript` → Malicious headers discarded; zero injected markup.

---

## 5. External Verification & Limitations

- **Live Project Demos**:
  - `https://jobhub-pro.ai.studio/` → Verified reachable (`HTTP 200`)
  - `https://healthlead-ai.ai.studio/` → Verified reachable (`HTTP 200`)
- **Live GitHub API**:
  - `https://api.github.com/users/harig9` → `HTTP 200` (`1` public repo: `hari-portfolio`)
  - `https://api.github.com/users/guruvugallahari9` → `HTTP 200` (`2` public repos: `cognevance_promptPlayground`, `cognevance_studyMateAI`)
- **Resume Google Drive URL**:
  - `https://drive.google.com/file/d/1fkflY9KBlTm7MKV8RIVVqAjuKJn2Kfg3/view` currently returns `HTTP 302` redirecting to `accounts.google.com/ServiceLogin`. Changing Google Drive sharing to **Anyone with the link → Viewer** resolves this outside the codebase.
