# Guruvu Galla Hari (GGH) — Personal Portfolio

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=flat-square&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white)
![PDF.js](https://img.shields.io/badge/PDF.js-6.5-EC1C24?style=flat-square&logo=adobeacrobatreader&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Ready-000000?style=flat-square&logo=vercel&logoColor=white)

Personal portfolio website for **Guruvu Galla Hari** — BCA Honours student, Full Stack Web Development Intern, and aspiring Data Analyst & AI Engineer from Kadapa, Andhra Pradesh, India. Built with semantic HTML5, modern CSS3 glassmorphism (Dark & Light themes), modular Vanilla ES6+ JavaScript and TypeScript, on-demand PDF.js certificate rendering, live project health synchronization, dual GitHub profile integration, and Vercel-ready serverless API routes.

---

## Developer Information

| Field | Details |
|---|---|
| **Developer** | Guruvu Galla Hari (GGH) |
| **Education** | BCA (Honours), Sri Hari Degree College (Autonomous), Kadapa |
| **Focus Areas** | Full Stack Web Development, Data Analytics, Python & AI Engineering |
| **GitHub (Primary Account)** | [@harig9](https://github.com/harig9) |
| **GitHub (Additional Account)** | [@guruvugallahari9](https://github.com/guruvugallahari9) |
| **GitHub Repository** | [github.com/harig9/hari-portfolio](https://github.com/harig9/hari-portfolio) |
| **LinkedIn** | [linkedin.com/in/guruvu-galla-hari](https://www.linkedin.com/in/guruvu-galla-hari/) |
| **Email** | `g.hari9705@gmail.com` |
| **Live Deployment (Vercel)** | [hari-portfolio-umber.vercel.app](https://hari-portfolio-umber.vercel.app) |

---

## Project Overview

This portfolio presents Guruvu Galla Hari's academic background, full-stack internship experience, featured AI web applications, Python learning journey, verified certificates, and live public GitHub activity in a single responsive, zero-framework-bloat web application. It is designed to run cleanly both in local Express development and on Vercel with zero mandatory environment variables.

---

## Key Features

- **Dark & Light Mode** — Persisted theme toggle with flash-free startup script and accessible contrast across both themes.
- **Responsive Navigation & Scroll Spy** — Sticky header, scroll progress bar, desktop/mobile drawer navigation, active section highlighting, and reduced-motion awareness.
- **Interactive Technical Skills Filter** — Filterable skill categories (`All`, `Frontend`, `Backend`, `Data`, `Tools`).
- **Live Synchronized Projects Showcase** — Displays **JobHub Pro — AI Career Suite** and **HealthLead AI — Healthcare Lead Generation & Intelligence Engine** with live availability checks (`/api/project-sync`), manual & 5-minute auto-sync, details modal, and verified baseline fallback.
- **My Learning Journey Dashboard** — Tracks the 20-Day Python Learning Challenge (started December 4, 2026) with real computed stats, activity heatmap calendar, expandable code blocks with syntax highlighting & copy button, roadmap progress, and LinkedIn post links.
- **On-Demand Certificate Viewer & Downloads** — Displays original **EDU TANTR** (2-page PDF rendered via lazily loaded `pdfjs-dist` canvas) and **Simplilearn SkillUp OOPs in Java** (Certificate ID `8391445` PNG + PDF) with zoom, page navigation, fullscreen, and direct PDF downloads.
- **Dual Independent GitHub Profiles** — Live REST API integration for both `@harig9` and `@guruvugallahari9` with real profile photos, public repository lists, language tags, star/fork counts, per-profile refresh buttons, 5-minute auto-refresh, and graceful rate-limit caching.
- **Resume Preview & Download** — Direct View and Download links configured out of the box (with optional `VITE_RESUME_URL` override) plus an interactive request fallback modal.
- **Validated Contact Form with Zero-Config Fallback** — Client + server-side input validation (`/api/contact`) with optional Formspree forwarding; automatically provides pre-filled Email (`mailto:`) and WhatsApp buttons when Formspree is not configured.

---

## Actual Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend Markup & Styling** | Semantic HTML5, CSS3 (`css/style.css`, CSS Custom Properties, Flexbox, Grid) |
| **Client Scripts** | Vanilla ES6+ JavaScript (`js/script.js`), TypeScript (`src/projectsSync.ts`, `src/learningJourney.ts`) |
| **Document Rendering** | `pdfjs-dist` (v6.5.438, dynamically code-split on demand) |
| **Build Tooling** | Vite 8.3 (`vite.config.ts`), TypeScript (`tsc --noEmit`), `tsx` |
| **Backend & Serverless APIs** | Express 4.21 (`server.ts` for local dev / Node), Vercel Serverless Functions (`api/contact.ts`, `api/project-sync.ts`) |
| **External Integrations** | Public GitHub REST API (`api.github.com`), Optional Formspree (`FORMSPREE_ENDPOINT`), Google Fonts (`Sora`, `Plus Jakarta Sans`, `JetBrains Mono`) |

---

## Portfolio Sections

1. **Hero (`#home`)** — Introduction, typing role titles, primary Resume & Contact CTAs, social links, and uncropped 4:5 portrait photo.
2. **About Me (`#about`)** — Background summary, personal profile highlights, and focus areas.
3. **Technical Skills (`#skills`)** — Interactive category filter covering Frontend, Backend, Databases, Data Analytics, and Tools.
4. **Education (`#education`)** — Academic timeline including BCA (Honours) at Sri Hari Degree College (Autonomous), Kadapa.
5. **Internship (`#internship`)** — Full Stack Web Development Internship at EDU TANTR (July 2025 – October 2025).
6. **Projects (`#projects`)** — Live-synchronized cards for **JobHub Pro** and **HealthLead AI** with details modal and live demo links.
7. **My Learning Journey (`#learning-journey`)** — Real daily progress dashboard, calendar heatmap, roadmap, and Python coding entries.
8. **Certifications (`#certifications`)** — Original EDU TANTR & Simplilearn SkillUp (`8391445`) previews, fullscreen viewer, and PDF downloads.
9. **GitHub Profiles (`#github`)** — Dual independent cards for `@harig9` and `@guruvugallahari9`.
10. **Resume (`#resume`)** — Direct Resume View and Download actions.
11. **Contact (`#contact`)** — Direct contact info with one-click copy buttons, social icons, and validated message form.

---

## Project Architecture

```text
hari-portfolio/
├── api/
│   ├── contact.ts               # Vercel serverless + shared contact form validator/Formspree proxy
│   └── project-sync.ts          # Vercel serverless + shared live availability & metadata sync
├── css/
│   └── style.css                # Complete dark/light theme styles & responsive layout rules
├── docs/
│   ├── ARCHITECTURE.md          # System architecture & data-flow documentation
│   ├── DEPLOYMENT_GUIDE.md      # GitHub & Vercel deployment instructions
│   ├── PROJECT_REPORT.md        # Release project report
│   └── TESTING_REPORT.md        # Verified build, browser, responsive, API & security test results
├── js/
│   └── script.js                # Main client controller (theme, nav, PDF.js lazy loader, GitHub API, contact form)
├── public/
│   ├── assets/                  # Static profile photo, original certificates, HealthLead AI thumbnail
│   ├── robots.txt               # Crawler rules (auto-populated with deployment sitemap URL on Vercel)
│   └── sitemap.xml              # XML sitemap (auto-populated from real deployment origin at build/runtime)
├── screenshots/                 # Genuine headless Chromium screenshots across desktop & mobile
├── src/
│   ├── data/
│   │   ├── learningJourney.ts   # Structured daily Python learning entries & roadmap config
│   │   └── projectsRegistry.ts  # Verified baseline configuration for JobHub Pro & HealthLead AI
│   ├── learningJourney.ts       # Learning dashboard, heatmap, syntax highlighter & modal viewer
│   └── projectsSync.ts          # Live project sync UI, localStorage cache & details modal
├── index.html                   # Semantic HTML5 document, SEO metadata & JSON-LD Person schema
├── server.ts                    # Local development & Node Express server (port 3000)
├── vite.config.ts               # Vite build config, bundle cleanup & build-time canonical URL injection
├── vercel.json                  # Vercel framework config, security headers, caching & SPA rewrites
├── .env.example                 # Secret-free reference of optional environment variables
├── .gitignore                   # Excludes node_modules, dist, .env*, workspace & temp artifacts
└── package.json                 # Scripts & minimal runtime dependencies
```

For full architectural diagrams and request flows, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Screenshots

### Desktop — Hero (Dark Mode & Light Mode)

| Dark Mode (1440×900) | Light Mode (1440×900) |
|---|---|
| ![Desktop Hero Dark](screenshots/desktop-hero-dark.png) | ![Desktop Hero Light](screenshots/desktop-hero-light.png) |

### Projects (Live Sync) & Learning Journey

| Live-Synchronized Projects | My Learning Journey Dashboard |
|---|---|
| ![Projects Section](screenshots/desktop-projects.png) | ![Learning Journey](screenshots/desktop-learning-journey.png) |

### Certifications, Dual GitHub Profiles & Mobile View

| Original Certificates Preview | Dual GitHub Profiles | Mobile Layout (375×812) |
|---|---|---|
| ![Certifications](screenshots/desktop-certifications.png) | ![GitHub Profiles](screenshots/desktop-github-profiles.png) | ![Mobile Responsive](screenshots/mobile-responsive.png) |

---

## Installation & Local Development

### Prerequisites

- **Node.js** `>= 20` (tested on Node.js `v22`)
- **npm** (or **bun**, lockfile included)

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/harig9/hari-portfolio.git
cd hari-portfolio

# 2. Install dependencies
npm install

# 3. (Optional) Copy environment template if you want Formspree or a custom resume override
cp .env.example .env

# 4. Start the local development server on http://localhost:3000
npm run dev
```

### Available Commands

| Command | Description |
|---|---|
| `npm run dev` | Starts Express + Vite middleware dev server on `http://localhost:3000` |
| `npm run lint` | Runs TypeScript type validation (`tsc --noEmit`) |
| `npm run build` | Builds optimized production bundle into `dist/` |
| `npm run preview` | Previews the built `dist/` bundle locally via Vite |
| `npm start` | Runs the production Express server (`tsx server.ts`) |
| `npm run clean` | Removes the `dist/` build output directory |

---

## Production Build & Deployment

```bash
npm run lint
npm run build
```

Production build outputs to `dist/` with automatic code splitting (`pdfjs-dist` is loaded lazily in its own chunk so initial JS stays ~160 KB).

### Deploying on Vercel

This repository includes a pre-configured `vercel.json` and serverless functions in `api/`:

- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**: None required. Optionally set `FORMSPREE_ENDPOINT`, `CONTACT_TO_EMAIL`, `VITE_RESUME_URL`, or `APP_URL` in **Vercel Project Settings → Environment Variables**.

Full step-by-step instructions and repository notes are documented in [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md).

---

## Testing Results Summary

All verification checks were executed against the live running application and production build:

- **TypeScript Validation (`npm run lint`)**: Passed (`0` errors).
- **Production Build (`npm run build`)**: Passed; main JS bundle `160 KB` (lazy `pdfjs-dist` chunk `775 KB`), CSS `79 KB`.
- **Headless Chromium E2E & Console Audit**: `0` console errors, `0` page errors, `0` failed network requests across all sections and modals.
- **Responsive Overflow Check**: `0px` horizontal overflow at `375px` (`375/375`), `768px` (`768/768`), and `1440px` (`1440/1440`).
- **Backend & Serverless APIs**: Verified `/api/contact` (validation `400`, payload cap `413`, method guard `405`, Formspree & unconfigured fallback `200`, `Cache-Control: no-store`) and `/api/project-sync` (both projects verified `Online` HTTP `200`, unapproved ID rejected `400`, method guard `405`).
- **Security & Dependency Audit**: `bun audit` reported `0` vulnerabilities across 184 packages; full source scan found `0` hardcoded secrets.

Full details and evidence are recorded in [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md).

---

## Known Limitations

1. **Google Drive Resume Sharing Permission**: The configured Google Drive resume URL (`https://drive.google.com/file/d/1fkflY9KBlTm7MKV8RIVVqAjuKJn2Kfg3/view`) currently redirects unauthenticated visitors (`HTTP 302`) to Google Sign-In. Updating that file's Google Drive sharing setting to **Anyone with the link → Viewer** (or adding a local `public/assets/resume.pdf`) enables direct anonymous viewing and downloading.
2. **GitHub Public API Rate Limit**: Unauthenticated client-side requests to `api.github.com` are subject to GitHub's 60 requests/hour per-IP limit. The portfolio handles rate limits gracefully by falling back to cached `localStorage` snapshots and showing clear status messages without fabricating data.
3. **Learning Journey Day 3 Screenshots**: Day 3 (`Python Type Casting`) currently has no attached screenshot images and is scheduled to be updated during the regular 5-day Learning Journey update cycle.

---

## Documentation

- [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md) — Executive project report and feature inventory
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Technical architecture and module boundaries
- [`docs/TESTING_REPORT.md`](docs/TESTING_REPORT.md) — Detailed test matrix and verification results
- [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md) — GitHub release and Vercel deployment guide
