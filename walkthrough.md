# Security Summary

**Reviewed Files**: 9 (`index.html`, `css/style.css`, `js/script.js`, `server.ts`, `api/contact.ts`, `vite.config.ts`, `package.json`, `.env.example`, `vercel.json`)
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Outbound URL Host Allowlist | `server.ts` | 58 | `isValidFormspreeUrl` checked `hostname.endsWith('formspree.io')`, which could match lookalike domains ending in `formspree.io`. | Medium | Fixed | Restricted hostname check to exact `formspree.io` or subdomains `.formspree.io` in both `server.ts` and `api/contact.ts`. |
| Static Hosting Asset Fallback | `js/script.js` | 412 | `initAssetsAndResume()` only ran its `HEAD` asset fallback inside `catch`, leaving certificate PDF previews disabled if `/api/assets-status` returned HTTP 404/HTML on static hosting. | Medium | Fixed | Added explicit `loadedFromApi` flag so static hosts always probe `/assets/...` via `HEAD` and resolve real assets reliably. |
| Unused Dependencies & Env Keys | `package.json`, `.env.example`, `vite.config.ts` | 14 | Unused packages (`@google/genai`, React, Tailwind, Motion, Lucide) and `GEMINI_API_KEY` were declared, and duplicate attachment files in `public/assets/aistudio/` were copied into `dist/`. | Low | Fixed | Removed unused dependencies and `GEMINI_API_KEY`, and excluded `dist/assets/aistudio/` from production builds. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Server-Side Secrets | `server.ts`, `api/contact.ts` | `FORMSPREE_ENDPOINT` is read exclusively from `process.env` on the server / Vercel function and never bundled into browser JS. |
| GitHub API Output Rendering | `js/script.js` | All repository names, descriptions, bios, and dates are HTML-escaped via `esc()`, and external URLs are restricted to `http:` / `https:` via `sanitizeExternalUrl()`. |
| Input Validation & Size Limits | `server.ts`, `api/contact.ts` | Contact payloads validate `name`, `email`, `subject`, and `message` lengths and RFC-compliant email structure, with a `64kb` Express JSON body limit. |
| HTTP Security Headers | `server.ts`, `vercel.json` | Sends `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`, while disabling `x-powered-by`. |
| Dependency Audit | `bun.lock` | `bun audit` checked 274 packages with 0 known vulnerabilities. |

## PoC Verification

### 1. Outbound Formspree Host Allowlist Bypass Prevention

#### Summary
| Field | Value |
|---|---|
| Issue Type | Loose Outbound URL Host Check |
| Impact | Medium |
| Affected File | `server.ts:55-62` & `api/contact.ts:44-52` |
| Test Scenario | `FORMSPREE_ENDPOINT="https://evilformspree.io/f/abc123"` |

#### How It Was Fixed
Tightened `isValidFormspreeUrl()` to allow only `parsed.protocol === 'https:'` paired with `parsed.hostname === 'formspree.io' || parsed.hostname.endsWith('.formspree.io')`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/contact` receives valid contact fields | Enters Formspree configuration check (`server.ts:148` / `api/contact.ts:95`) |
| 2 | Calls `isValidFormspreeUrl("https://evilformspree.io/f/abc123")` | Hostname is neither `'formspree.io'` nor `*.formspree.io` (`false`) |
| 3 | Route exits immediately before calling `fetch()` | **Blocked Safely** (`HTTP 503`, zero outbound request) |

#### Conclusion
**Fix Verified** - Lookalike domains ending in `formspree.io` without a dot boundary can no longer pass validation.

### 2. Static Hosting Asset Discovery Fallback

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unexecuted Asset Fallback on HTTP 404/HTML Response |
| Impact | Medium |
| Affected File | `js/script.js:412-462` |
| Test Scenario | Static deployment returning `404 Not Found` (`text/html`) for `/api/assets-status` |

#### How It Was Fixed
Tracked `loadedFromApi` explicitly and ran the `HEAD` fallback probe whenever `/api/assets-status` does not return `200 OK` with `application/json`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `initAssetsAndResume()` fetches `/api/assets-status` | Static host returns `404` HTML without throwing |
| 2 | `if (res.ok && contentType.includes('application/json'))` evaluates `false` | `loadedFromApi` remains `false` |
| 3 | `if (!loadedFromApi)` executes `HEAD` requests for `profile.jpg`, PDFs, and PNG | **Resolved Safely** (Assets verified and PDF previews render) |

#### Conclusion
**Fix Verified** - Certificate PDFs and previews work on both Express and static Vercel hosting.
