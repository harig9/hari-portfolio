# Guruvu Galla Hari (GGH) — Personal Portfolio

Personal portfolio for **Guruvu Galla Hari** (Full Stack Developer | Aspiring Data Analyst), built with **HTML5**, **CSS3** (`css/style.css`), **Vanilla JavaScript** (`js/script.js`), **PDF.js** (`pdfjs-dist`), and **Express** / **Vercel Serverless** contact routing (`server.ts`, `api/contact.ts`).

## Project Structure

- `index.html` — Semantic HTML5 portfolio markup and SEO metadata
- `css/style.css` — Dark Navy + Neon Purple & Cyan glassmorphism styles with Light Mode
- `js/script.js` — Vanilla JS controller (typing effect, theme toggle, GitHub REST API, PDF.js canvas & image certificate modal, Formspree contact validation, copy buttons)
- `src/data/learningJourney.ts` — Structured daily entries, categories, and metadata for **My Learning Journey**
- `src/learningJourney.ts` — Dashboard stats, GitHub-style activity calendar, timeline cards, Python syntax highlighting, fullscreen screenshot lightbox, and LinkedIn embeds
- `public/assets/` — Profile photo (`profile.jpg`), EDU TANTR PDF (`full-stack-certificate.pdf`), Simplilearn PDF & PNG (`java-certificate.pdf`, `java-certificate.png`), plus optional `public/assets/learning/` for daily screenshots and notes
- `public/robots.txt` & `public/sitemap.xml` — Search indexing configuration
- `server.ts` — Express server for local development and Node deployments
- `api/contact.ts` & `vercel.json` — Vercel serverless `/api/contact` Formspree proxy and static SPA routing

## Updating My Learning Journey

1. Open `src/data/learningJourney.ts` and add a new object to `LEARNING_ENTRIES` using the template at the top of the file.
2. Place coding screenshots or downloadable notes in `public/assets/learning/` and reference them as `/assets/learning/your-file.png` or `/assets/learning/your-notes.pdf`.
3. Add your actual `linkedinPostUrl` (and optional official `linkedinEmbedUrl` from LinkedIn's *Embed this post* dialog) and `githubUrl` when ready.
4. Set `published: true` to show an entry publicly (or `false` to keep it as a draft).
5. Run `npm run lint && npm run build`, then commit and push to GitHub — Vercel deploys updates automatically.

## Environment Variables (All Optional)

No environment variables are required to build or deploy on Vercel. Optionally set any of these in `.env` locally or in **Vercel Project Settings -> Environment Variables**:

- `VITE_RESUME_URL` *(optional)* — Public Google Drive or hosted PDF resume URL (can also be set directly in `PORTFOLIO_CONFIG.resumeUrl` inside `js/script.js`). When unset, visitors can request the resume via Email or WhatsApp.
- `FORMSPREE_ENDPOINT` *(optional, server-side secret)* — Formspree endpoint URL (`https://formspree.io/f/...`). When unset, the contact form offers pre-filled Email (`mailto:`) and WhatsApp fallback buttons with zero errors.
- `CONTACT_TO_EMAIL` *(optional)* — Recipient email metadata (`g.hari9705@gmail.com`) forwarded with Formspree submissions.
- `APP_URL` *(optional)* — Canonical production URL injected into `dist/index.html`, `robots.txt`, and `sitemap.xml` at build time (Vercel automatically supplies `VERCEL_PROJECT_PRODUCTION_URL`).

## Local Development & Verification

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

```bash
npm run lint
npm run build
```

## Deploying to Vercel via GitHub (`harig9/hari-portfolio`)

1. Push the repository to GitHub (`.env*` is ignored by `.gitignore`).
2. Import `harig9/hari-portfolio` in Vercel:
   - **Framework Preset**: Vite (`vercel.json` is pre-configured)
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Deploy immediately (or optionally add `VITE_RESUME_URL` / `FORMSPREE_ENDPOINT` in Vercel Environment Variables).
