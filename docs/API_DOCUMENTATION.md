# API Documentation

Base URL:
- **Same-origin (Vercel & combined preview):** `/api`
- **Standalone local backend:** `http://localhost:5000/api`
- **Separate hosted backend (e.g., Render):** `https://<your-backend-host>/api`

All API responses return JSON with a boolean `ok` field.

---

## 1. Health Check
`GET /api/health`

**Response `200 OK`:**
```json
{
  "ok": true,
  "status": "healthy",
  "service": "hari-portfolio-api",
  "version": "2.0.0",
  "environment": "development",
  "timestamp": "2026-12-24T03:54:26.693Z",
  "uptimeSeconds": 42
}
```

---

## 2. Assets Status
`GET /api/assets-status`

Reports presence of the profile photo, all 7 public certificates, certificate images/thumbnails, the Railway dashboard viewer, and the configured public resume URL.

**Response `200 OK`:**
```json
{
  "ok": true,
  "photo": true,
  "certificates": {
    "edu-tantr-fswd": true,
    "simplilearn-java-oops": true,
    "reliance-python-programming": true,
    "outskill-ai-orchestrator": true,
    "lfv-application-screening": true,
    "iitg-product-matters-6": true,
    "brainic-career-guidance": true
  },
  "certificateImages": {
    "simplilearn-java-oops": true,
    "lfv-application-screening": true
  },
  "certificateThumbnails": {
    "edu-tantr-fswd": true,
    "simplilearn-java-oops": true,
    "reliance-python-programming": true,
    "outskill-ai-orchestrator": true,
    "lfv-application-screening": true,
    "iitg-product-matters-6": true,
    "brainic-career-guidance": true
  },
  "railwayViewer": true,
  "resumeUrl": ""
}
```

---

## 3. Project Synchronization
`GET /api/project-sync?projectId=all|jobhub-pro|healthlead-ai&force=0|1`

Checks live availability and optional validated JSON metadata strictly for approved HTTPS hosts (`jobhub-pro.ai.studio`, `healthlead-ai.ai.studio`). Uses a 15s soft cache (4s cooldown when `force=1`).

- **Rate Limit:** 30 requests / minute per IP
- **Error `400 Bad Request`:** `{ "ok": false, "error": "Unapproved project identifier." }`
- **Error `502 Bad Gateway`:** `{ "ok": false, "error": "Unable to complete project synchronization right now." }`

**Response `200 OK` (`projectId=all`):**
```json
{
  "ok": true,
  "syncedAt": "2026-12-24T03:54:26.693Z",
  "projects": [
    {
      "projectId": "jobhub-pro",
      "deploymentUrl": "https://jobhub-pro.ai.studio/",
      "availability": "online",
      "httpStatus": 200,
      "checkedAt": "2026-12-24T03:54:26.693Z",
      "metadataSource": "deployment_only",
      "metadataEndpoint": null,
      "deploymentLastModified": null,
      "metadata": null
    }
  ]
}
```

---

## 4. GitHub Profile Proxy
`GET /api/github-profile?username=harig9|guruvugallahari9&force=0|1`

Fetches and caches public GitHub user & repository data for the two approved portfolio accounts (5-minute cache TTL). Uses optional server-side `GITHUB_TOKEN` when configured.

- **Rate Limit:** 30 requests / minute per IP
- **Error `400 Bad Request`:** `{ "ok": false, "error": "Unapproved GitHub username." }`
- **Error `429 Too Many Requests`:** GitHub unauthenticated rate limit or local limiter reached.

**Response `200 OK`:**
```json
{
  "ok": true,
  "username": "harig9",
  "fetchedAt": "2026-12-24T03:54:26.693Z",
  "fromCache": false,
  "user": {},
  "repos": []
}
```

---

## 5. Contact Form Submission
`POST /api/contact`

**Request Body (JSON, max 64 KB):**
```json
{
  "name": "Sender Name",
  "email": "sender@example.com",
  "subject": "Opportunity inquiry",
  "message": "Hello Hari, I would like to connect."
}
```

Validation rules:
- `name`: 2–100 chars
- `email`: valid email address, max 160 chars
- `subject`: 3–150 chars
- `message`: 10–3000 chars

- **Rate Limit:** 10 requests / minute per IP
- **Response `200 OK` (Formspree configured):** `{ "ok": true, "message": "Your message has been sent successfully via Formspree." }`
- **Response `200 OK` (Formspree unset):** `{ "ok": false, "unconfigured": true, "message": "Direct contact options are ready below..." }`
- **Error `400 Bad Request`:** Validation error or invalid JSON syntax (`code: "INVALID_JSON"`).
- **Error `413 Payload Too Large`:** Request exceeds 64 KB.
- **Error `429 Too Many Requests`:** Rate limit exceeded (`code: "RATE_LIMITED"`).
- **Error `502 Bad Gateway`:** Upstream Formspree unreachable.

---

## Common Error Format
```json
{
  "ok": false,
  "error": "Human-readable error message.",
  "code": "NOT_FOUND"
}
```
Unknown API routes return `404` JSON (`code: "NOT_FOUND"`). Missing `/assets/*` files return `404 text/plain`.
