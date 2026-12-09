# Project Report — Personal Portfolio Website

**Developer**: Guruvu Galla Hari (GGH)  
**Approved GitHub Repository**: `https://github.com/harig9/hari-portfolio` (branch: `main`)  
**Existing Live Vercel URL**: `https://hari-portfolio-umber.vercel.app`  
**Release Audit Date**: December 8, 2026

---

## 1. Executive Summary

This project is the official personal portfolio website for **Guruvu Galla Hari**, a BCA (Honours) student at Sri Hari Degree College (Autonomous), Kadapa, Andhra Pradesh, India, focusing on Full Stack Web Development, Data Analytics, and AI Engineering.

The site combines a dark-navy and violet-cyan glassmorphism design (with a full Light Mode) and lightweight, framework-free client code (`HTML5`, `CSS3`, Vanilla `ES6+` JavaScript, and modular `TypeScript`) backed by dual-runtime serverless/Express API endpoints for contact delivery and live project verification.

---

## 2. Verified Content & Feature Inventory

| Module | Scope & Verified Implementation |
|---|---|
| **Identity & Hero** | Full name, location (Kadapa, Andhra Pradesh, India), typing animation across 5 role titles, uncropped 4:5 portrait photo (`/assets/profile.jpg`), primary Resume & Contact CTAs, and social links (GitHub, LinkedIn, Instagram, WhatsApp, Email). |
| **About & Technical Skills** | Concise bio, academic highlights, and interactive category filter (`All`, `Frontend`, `Backend`, `Data`, `Tools`). |
| **Education & Internship** | BCA (Honours) timeline and EDU TANTR Full Stack Web Development Internship (July 2025 – October 2025). |
| **Live-Synchronized Projects** | **JobHub Pro — AI Career Suite** (`https://jobhub-pro.ai.studio/`) and **HealthLead AI — Healthcare Lead Generation & Intelligence Engine** (`https://healthlead-ai.ai.studio/`) with server-verified availability badges, 5-minute auto-sync, manual refresh, and accessible details modal. |
| **My Learning Journey** | 20-Day Python Learning Challenge tracker (started December 4, 2026) with computed KPI cards, activity heatmap calendar, syntax-highlighted code snippets with copy buttons, roadmap, and LinkedIn post links. |
| **Certifications** | Original **EDU TANTR** 2-page PDF certificate (lazy-rendered via `pdfjs-dist` canvas) and **Simplilearn SkillUp OOPs in Java** certificate (`ID: 8391445`, original PNG preview + PDF download), with fullscreen zoomable modal viewer. |
| **Dual GitHub Profiles** | Separate live cards for `@harig9` and `@guruvugallahari9` powered by the GitHub REST API with individual refresh buttons, 5-minute auto-refresh, and rate-limit caching. |
| **Resume & Contact** | Direct View/Download resume links plus validated Contact Form (`/api/contact`) supporting optional Formspree forwarding and zero-config pre-filled Email/WhatsApp fallback. |

---

## 3. Release Improvements Completed

1. **SEO & Canonical Accuracy**: Removed hardcoded references to an unrelated third-party domain (`hari-portfolio.vercel.app`) from `index.html`, `vite.config.ts`, `server.ts`, `public/robots.txt`, and `public/sitemap.xml`. Canonical URLs, `og:url`, absolute social preview URLs, `robots.txt` sitemap pointers, and `sitemap.xml` entries are now populated exclusively from real build-time deployment variables (`APP_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`) or validated runtime origins.
2. **Performance Optimization**:
   - Dynamically code-split `pdfjs-dist` and its worker so the initial main JS bundle dropped from **~928 KB to 160 KB** (~83% reduction), loading PDF.js only when approaching `#certifications` or opening a certificate viewer.
   - Re-encoded `public/assets/healthlead-ai-thumbnail.jpg` as a progressive JPEG, reducing file size from **622 KB to 129 KB** (~79% reduction) with no loss of visual clarity.
   - Eliminated 4 redundant blocking startup `HEAD` probes and throttled scroll listeners with `requestAnimationFrame`.
3. **Responsive & UX Reliability**:
   - Fixed a 3px horizontal overflow at `375px` mobile width caused by off-edge tooltip pseudo-elements in the Contact section (`375/375` verified).
   - Adjusted `/api/project-sync` client/server timeouts (`15s` client / `5s` per-probe server) so cold live checks consistently resolve to **Online** without premature aborts.
   - Consolidated duplicate `/api/contact` logic between Express and Vercel serverless functions and hardened header, payload, and URL validation across frontend and backend.
4. **Repository Hygiene**: Hardened `.gitignore` to exclude temporary workspace folders (`.aistudio/`, `.vercel/`, `public/assets/aistudio/`), logs, build outputs, and `.env*` files while retaining `.env.example`.

---

## 4. Known Non-Blocking Operational Items

- **Google Drive Resume Sharing**: The configured resume file on Google Drive currently requires Google Sign-In (`HTTP 302` redirect). Switching sharing to **Anyone with the link → Viewer** (or adding `public/assets/resume.pdf`) will make public resume viewing seamless.
- **GitHub Repository Target**: `harig9/hari-portfolio` already exists and powers `https://hari-portfolio-umber.vercel.app`, whereas `guruvugallahari9/hari-portfolio` does not yet exist (`HTTP 404`). Before pushing, confirm whether to update `harig9/hari-portfolio` or initialize and push to a new `guruvugallahari9/hari-portfolio` repository.
