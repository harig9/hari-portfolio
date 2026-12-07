# Security Summary

**Reviewed Files**: 15 (`index.html`, `css/style.css`, `js/script.js`, `src/projectsSync.ts`, `src/data/projectsRegistry.ts`, `src/learningJourney.ts`, `src/data/learningJourney.ts`, `server.ts`, `api/contact.ts`, `api/project-sync.ts`, `vite.config.ts`, `package.json`, `.env.example`, `vercel.json`, `public/sitemap.xml`)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Host & Protocol Header Validation | `server.ts` | 64 | `resolvePublicBaseUrl()` interpolated unvalidated `X-Forwarded-Host` and `X-Forwarded-Proto` headers directly into `/robots.txt` and `/sitemap.xml`. | Medium | Fixed | Added strict hostname validation, `http`/`https`-only protocol validation, localhost/private host rejection, `new URL()` normalization, and XML escaping on `/sitemap.xml`. |
| Serverless Request Payload Cap | `api/contact.ts` | 73 | When `req.body` arrived as a raw string on Vercel serverless invocations, it was passed directly to `JSON.parse()` without enforcing the 64 KB cap. | Low | Fixed | Added a `64 * 1024` byte size guard returning HTTP `413` before `JSON.parse()`, consolidated duplicate Express logic onto `processContactSubmission()`, and added `Cache-Control: no-store`. |
| Custom Port Restriction in Project Sync | `api/project-sync.ts` | 152 | `validateApprovedUrl()` validated hostname allowlists for fetched project metadata but did not explicitly reject custom non-default ports. | Low | Fixed | Rejected URLs carrying an explicit port (`if (parsed.port) return undefined;`) in addition to strict HTTPS and host allowlist checks. |
| Resume Path & Google Drive Host Check | `js/script.js` | 1372 | `sanitizeResumeUrl()` allowed any `/assets/...` string without blocking path traversal sequences, and `getResumeTargetUrl()` used a substring `.includes('drive.google.com')` check. | Low | Fixed | Blocked `..` and `\` in local `/assets/` paths and replaced substring host checks with exact `drive.google.com` or `*.drive.google.com` hostname checks via `new URL()`. |
| Outbound Formspree Host Allowlist | `api/contact.ts` | 48 | `isValidFormspreeUrl()` previously used `.endsWith('formspree.io')`, which could match lookalike domains without a dot boundary. | Medium | Fixed | Restricted hostname checks to exact `formspree.io` or subdomains `.formspree.io` and shared this single validator across both Express and Vercel endpoints. |
| Unused Dependencies & Build Hygiene | `package.json`, `.env.example`, `vite.config.ts` | 14 | Unused packages and unnecessary API key placeholders were removed and duplicate attachment files in `public/assets/aistudio/` were excluded from `dist/`. | Low | Fixed | Kept only active runtime dependencies and stripped `dist/assets/aistudio/` and `dist/assets/README.txt` during production builds. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Server-Side Secrets | `server.ts`, `api/contact.ts` | `FORMSPREE_ENDPOINT` is read exclusively from `process.env` on the server / Vercel function and never bundled into client JavaScript. |
| Output Escaping & URL Validation | `js/script.js`, `src/projectsSync.ts`, `src/learningJourney.ts` | All dynamic GitHub data, synced project metadata, and learning entries are HTML-escaped, and external links are restricted to `http:` / `https:`. |
| Approved Project Fetch Allowlist | `api/project-sync.ts`, `server.ts` | `/api/project-sync` only fetches strictly allowlisted portfolio project IDs and hosts, follows zero uncontrolled redirects, and enforces timeouts and byte caps. |
| Input Validation & Cache Control | `server.ts`, `api/contact.ts` | Contact submissions validate `name`, `email`, `subject`, and `message` bounds with a `64kb` body cap and `Cache-Control: no-store`. |
| HTTP Security Headers | `server.ts`, `vercel.json` | Sends `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`, while disabling `x-powered-by`. |
| Dependency Audit | `bun.lock` | `bun audit` verified all 184 installed packages with 0 known vulnerabilities. |

## PoC Verification

### 1. Untrusted Forwarded Host & Protocol Injection in `/sitemap.xml` and `/robots.txt`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Request Header Interpolation in XML/Text Responses |
| Impact | Medium |
| Affected File | `server.ts:64-103` |
| Test Scenario | `GET /sitemap.xml` with `X-Forwarded-Host: evil.com"><script>alert(1)</script>` and `X-Forwarded-Proto: javascript` |

#### How It Was Fixed
Validated host headers against a strict hostname regex (`^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?::\d{1,5})?$`), allowed only `http` or `https` protocols, normalized via `new URL()`, rejected localhost/IP literals, and XML-escaped `<loc>` output.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `GET /sitemap.xml` with crafted `X-Forwarded-Host` and `X-Forwarded-Proto` headers | Calls `resolvePublicBaseUrl(req)` |
| 2 | `SAFE_HOST_HEADER_RE.test(host)` evaluates `false` and `proto` fails the `http`/`https` check | Untrusted headers are discarded immediately |
| 3 | Falls back to canonical `https://hari-portfolio.vercel.app` and runs `escapeXml()` | **Blocked Safely** (`<loc>https://hari-portfolio.vercel.app/</loc>`, zero injected markup) |

#### Conclusion
**Fix Verified** — Crafted `Host`, `X-Forwarded-Host`, and `X-Forwarded-Proto` headers can no longer poison or inject markup into `/sitemap.xml` or `/robots.txt`.

### 2. Oversized Raw String Body on Serverless Contact Endpoint

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Body Size Limit on Raw String Payloads |
| Impact | Low |
| Affected File | `api/contact.ts:73-84` |
| Test Scenario | `POST /api/contact` with a `70 KB` string payload |

#### How It Was Fixed
Enforced `Buffer.byteLength(rawBody, 'utf8') > 64 * 1024` inside `processContactSubmission()` before calling `JSON.parse()`, returning HTTP `413` cleanly.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `processContactSubmission()` receives a `70 KB` raw string payload | Checks byte length before parsing JSON |
| 2 | `Buffer.byteLength(rawBody, 'utf8') > MAX_CONTACT_BODY_BYTES` evaluates `true` | Skips `JSON.parse()` completely |
| 3 | Returns `{ status: 413, payload: { ok: false, error: 'Request payload is too large.' } }` | **Blocked Safely** (`HTTP 413`) |

#### Conclusion
**Fix Verified** — Oversized contact requests are rejected before parsing on both Express and Vercel serverless runtimes.

### 3. Lookalike Google Drive Host & Path Traversal in Resume URL Handling

#### Summary
| Field | Value |
|---|---|
| Issue Type | Loose URL Path and Hostname Matching |
| Impact | Low |
| Affected File | `js/script.js:1372-1402` |
| Test Scenario | `sanitizeResumeUrl('/assets/../server.ts')` and `getResumeTargetUrl('https://evil-drive.google.com.attacker.test/file/d/abc', 'download')` |

#### How It Was Fixed
Rejected `/assets/` paths containing `..` or `\` in `sanitizeResumeUrl()`, and parsed external URLs with `new URL()` to require exact `drive.google.com` or `*.drive.google.com` hostnames before constructing a download link.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `sanitizeResumeUrl('/assets/../server.ts')` detects `..` | Returns `''` (empty string) |
| 2 | `getResumeTargetUrl('https://evil-drive.google.com.attacker.test/file/d/abc', 'download')` parses hostname | Hostname is neither `'drive.google.com'` nor `*.drive.google.com` |
| 3 | Google Drive download rewrite is skipped | **Blocked Safely** |

#### Conclusion
**Fix Verified** — Path traversal segments and lookalike Drive domains are rejected safely.
