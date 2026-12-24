// Guruvu Galla Hari — Portfolio Interactive Controller (Vanilla ES6+ JavaScript)
import { initLearningJourney } from '../sections/learningJourney.ts';
import { initProjectsSync } from '../sections/projectsSync.ts';
import { apiClient } from '../services/apiClient.ts';
import {
  CERTIFICATES,
  CERTIFICATES_MAP,
  CERTIFICATE_FILTERS,
  fetchValidatedCertificateBlob,
  safeDownloadCertificate,
  validateBinarySignature,
  isLikelyHtmlResponse,
  validateCertificateResponse,
} from '../components/certificates.js';

let pdfjsLoaderPromise = null;

async function loadPdfJs() {
  if (!pdfjsLoaderPromise) {
    pdfjsLoaderPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
      .then(([pdfjsLib, workerMod]) => {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
        return pdfjsLib;
      })
      .catch((err) => {
        pdfjsLoaderPromise = null;
        throw err;
      });
  }
  return pdfjsLoaderPromise;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}


const PORTFOLIO_CONFIG = {
  fullName: 'Guruvu Galla Hari',
  email: 'g.hari9705@gmail.com',
  whatsappNumber: '+91 7093980219',
  whatsappUrl:
    'https://wa.me/917093980219?text=Hi%20Hari%2C%20I%20visited%20your%20portfolio%20and%20would%20like%20to%20connect%20with%20you.',
  instagramUsername: '@soul_boi_hari_9',
  instagramUrl: 'https://www.instagram.com/soul_boi_hari_9/',
  linkedinUrl: 'https://www.linkedin.com/in/guruvu-galla-hari/',
  githubUsername: 'harig9',
  githubUrl: 'https://github.com/harig9',
  githubProfiles: [
    {
      username: 'harig9',
      label: 'Primary GitHub Profile',
      url: 'https://github.com/harig9',
      containerId: 'github-card-harig9',
    },
    {
      username: 'guruvugallahari9',
      label: 'Additional GitHub Profile',
      url: 'https://github.com/guruvugallahari9',
      containerId: 'github-card-guruvugallahari9',
    },
  ],
  photoPath: '/assets/images/profile.jpg',
  // Public resume URL used directly when VITE_RESUME_URL is not overridden in the environment
  resumeUrl: 'https://drive.google.com/file/d/1fkflY9KBlTm7MKV8RIVVqAjuKJn2Kfg3/view',
  typingTitles: [
    'AI Developer Intern',
    'Full Stack Developer',
    'Aspiring Data Analyst',
    'BCA Honours Student',
    'Python Developer (Learning)',
  ],
  certificates: CERTIFICATES_MAP,
};

function resolveConfiguredResumeUrl() {
  try {
    const envResume = import.meta?.env?.VITE_RESUME_URL;
    if (typeof envResume === 'string' && envResume.trim()) {
      return envResume.trim();
    }
  } catch {
    // Not running under Vite module env
  }
  const direct = typeof PORTFOLIO_CONFIG.resumeUrl === 'string' ? PORTFOLIO_CONFIG.resumeUrl.trim() : '';
  return direct || '';
}

let assetState = {
  photo: true,
  certificates: Object.fromEntries(CERTIFICATES.map((c) => [c.id, true])),
  certificateImages: Object.fromEntries(
    CERTIFICATES.filter((c) => c.previewMode === 'image').map((c) => [c.id, true])
  ),
  certificateThumbnails: Object.fromEntries(
    CERTIFICATES.filter((c) => Boolean(c.thumbnailPath)).map((c) => [c.id, true])
  ),
  resumeUrl: resolveConfiguredResumeUrl(),
};

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --------------------------------------------------------------------------
   1. Dark / Light Theme Toggle
   -------------------------------------------------------------------------- */
function initTheme() {
  const root = document.documentElement;
  const toggleBtns = document.querySelectorAll('[data-theme-toggle]');

  const applyTheme = (theme) => {
    if (theme === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    try {
      localStorage.setItem('portfolio-theme', theme);
    } catch {
      // Ignore restricted storage
    }

    toggleBtns.forEach((btn) => {
      const label = btn.querySelector('.theme-label');
      const sunIcon = btn.querySelector('[data-icon-sun]');
      const moonIcon = btn.querySelector('[data-icon-moon]');
      const nextMode = theme === 'dark' ? 'Light' : 'Dark';

      btn.setAttribute('aria-label', `Switch to ${nextMode.toLowerCase()} mode`);
      if (label) label.textContent = `${nextMode} Mode`;
      if (sunIcon) sunIcon.style.display = theme === 'dark' ? 'inline-block' : 'none';
      if (moonIcon) moonIcon.style.display = theme === 'dark' ? 'none' : 'inline-block';
    });
  };

  let savedTheme = 'dark';
  try {
    if (localStorage.getItem('portfolio-theme') === 'light') {
      savedTheme = 'light';
    }
  } catch {
    savedTheme = 'dark';
  }
  applyTheme(savedTheme);

  toggleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTheme = root.classList.contains('dark') ? 'light' : 'dark';
      applyTheme(nextTheme);
    });
  });
}

/* --------------------------------------------------------------------------
   2. Navigation, Mobile Drawer, Scroll Progress & Back-to-Top
   -------------------------------------------------------------------------- */
function initNavigation() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  const progressBar = document.getElementById('scroll-progress');
  const backToTopBtn = document.getElementById('back-to-top');
  const brandLink = document.getElementById('brand-logo-link');
  const navLinks = document.querySelectorAll('.nav-link, .mobile-nav-link');

  const closeDrawer = () => {
    if (!drawer || !menuBtn) return;
    drawer.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open navigation menu');
  };

  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const isOpen = drawer.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(isOpen));
      menuBtn.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
    });
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', () => {
      closeDrawer();
    });
  });

  if (brandLink) {
    brandLink.addEventListener('click', (e) => {
      e.preventDefault();
      closeDrawer();
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer();
  });

  window.addEventListener(
    'resize',
    () => {
      if (window.innerWidth >= 1060) closeDrawer();
    },
    { passive: true }
  );

  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  const sectionIds = [
    'home',
    'about',
    'skills',
    'education',
    'experience',
    'projects',
    'learning-journey',
    'certifications',
    'github',
    'resume',
    'contact',
  ];

  const onScroll = () => {
    const scrollY = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;

    if (progressBar) {
      progressBar.style.transform = `scaleX(${ratio})`;
    }

    if (backToTopBtn) {
      backToTopBtn.classList.toggle('visible', scrollY > 400);
    }

    let currentId = 'home';
    if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 40) {
      currentId = 'contact';
    } else {
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 165) {
          currentId = id;
        }
      }
    }

    navLinks.forEach((link) => {
      const target = link.getAttribute('href')?.replace('#', '');
      const isActive = target === currentId;
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  let scrollTicking = false;
  const handleScroll = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      scrollTicking = false;
      onScroll();
    });
  };

  onScroll();
  window.addEventListener('scroll', handleScroll, { passive: true });
}

/* --------------------------------------------------------------------------
   3. Typing Animation
   -------------------------------------------------------------------------- */
function initTypingAnimation() {
  const target = document.getElementById('typing-text');
  if (!target) return;

  if (prefersReducedMotion()) {
    target.textContent = PORTFOLIO_CONFIG.typingTitles[0];
    return;
  }

  let titleIndex = 0;
  let charIndex = PORTFOLIO_CONFIG.typingTitles[0].length;
  let isDeleting = false;

  const tick = () => {
    if (prefersReducedMotion()) {
      target.textContent = PORTFOLIO_CONFIG.typingTitles[0];
      return;
    }

    const current = PORTFOLIO_CONFIG.typingTitles[titleIndex];
    target.textContent = current.slice(0, charIndex);

    let delay = 75;
    if (!isDeleting) {
      if (charIndex < current.length) {
        charIndex += 1;
      } else {
        isDeleting = true;
        delay = 1800;
      }
    } else if (charIndex > 0) {
      charIndex -= 1;
      delay = 40;
    } else {
      isDeleting = false;
      titleIndex = (titleIndex + 1) % PORTFOLIO_CONFIG.typingTitles.length;
      delay = 320;
    }

    window.setTimeout(tick, delay);
  };

  window.setTimeout(tick, 1400);
}

/* --------------------------------------------------------------------------
   4. Scroll Reveal Animations (IntersectionObserver for Sections & Cards)
   -------------------------------------------------------------------------- */
const REVEAL_CARD_SELECTOR = [
  '.focus-card',
  '.summary-box',
  '.skill-card',
  '.timeline-item',
  '.experience-card',
  '.project-shell',
  '.lj-kpi-card',
  '.lj-bento-wide',
  '.lj-roadmap-panel',
  '.lj-timeline-card',
  '.cert-card',
  '.github-stat-box',
  '.repo-card',
  '.contact-info-card',
  '.contact-form-card',
].join(', ');

let scrollRevealObserver = null;

function revealElement(el) {
  if (!el || el.classList.contains('visible')) return;
  const delayMs = parseInt(el.dataset.revealDelay || '0', 10) || 0;
  el.classList.add('visible');

  if (prefersReducedMotion()) {
    el.classList.add('reveal-settled');
    return;
  }

  window.setTimeout(() => {
    el.classList.add('reveal-settled');
    el.style.removeProperty('--reveal-delay');
  }, 580 + delayMs);
}

function observeRevealTargets(root = document) {
  const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
  const sectionTargets = Array.from(scope.querySelectorAll('.reveal'));
  const cardTargets = Array.from(scope.querySelectorAll(REVEAL_CARD_SELECTOR));

  const seen = new Set();
  const allTargets = [];

  cardTargets.forEach((card) => {
    if (card.closest('#home')) return;
    card.classList.add('reveal', 'reveal-card');
  });

  [...sectionTargets, ...cardTargets].forEach((el) => {
    if (el.closest('#home') || seen.has(el)) return;
    seen.add(el);
    allTargets.push(el);
  });

  if (!allTargets.length) return;

  // Apply subtle stagger delays to sibling cards inside grids/lists
  const parentGroups = new Map();
  allTargets.forEach((el) => {
    if (!el.classList.contains('reveal-card') || el.classList.contains('visible')) return;
    const parent = el.parentElement;
    if (!parent) return;
    if (!parentGroups.has(parent)) parentGroups.set(parent, []);
    parentGroups.get(parent).push(el);
  });

  parentGroups.forEach((siblings) => {
    siblings.forEach((card, index) => {
      const delayMs = Math.min(index * 65, 260);
      card.dataset.revealDelay = String(delayMs);
      card.style.setProperty('--reveal-delay', `${delayMs}ms`);
    });
  });

  if (prefersReducedMotion() || !('IntersectionObserver' in window) || !scrollRevealObserver) {
    allTargets.forEach((el) => revealElement(el));
    return;
  }

  allTargets.forEach((el) => {
    if (el.classList.contains('visible') || el.classList.contains('hidden')) return;
    const rect = el.getBoundingClientRect();
    // Ensure elements already above the viewport (e.g., after hash navigation) never stay hidden
    if (rect.bottom < 0) {
      revealElement(el);
      return;
    }
    scrollRevealObserver.observe(el);
  });
}

function initScrollReveal() {
  if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
    scrollRevealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            revealElement(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -36px 0px',
      }
    );
  }

  observeRevealTargets(document);
}

/* --------------------------------------------------------------------------
   5. Technical Skills Category Filter
   -------------------------------------------------------------------------- */
function initSkillFilter() {
  const filterBtns = document.querySelectorAll('[data-skill-filter]');
  const skillCards = document.querySelectorAll('[data-skill-card]');
  const skillsGrid = document.querySelector('.skills-grid');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selected = btn.getAttribute('data-skill-filter');

      filterBtns.forEach((other) => {
        const active = other === btn;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', String(active));
      });

      skillCards.forEach((card) => {
        const category = card.getAttribute('data-skill-card');
        const show = selected === 'all' || category === selected;
        card.classList.toggle('hidden', !show);
      });

      if (skillsGrid) {
        observeRevealTargets(skillsGrid);
      }
    });
  });
}

/* --------------------------------------------------------------------------
   6. Assets Check (Profile Photo, Certificate PDFs, Resume URL)
   -------------------------------------------------------------------------- */
async function initAssetsAndResume() {
  // Wire resume links and profile photos immediately without blocking network probes
  wireResumeActions();
  renderProfilePhotos();

  // Build and initialize the interactive 8-certificate dashboard with lazy previews
  initCertificatesDashboard();
}

function createProfilePhotoNode({ variant = 'hero', floating = false, loading = 'lazy', priority = 'auto' }) {
  const template = document.getElementById('profile-photo-template');
  let frameWrap;

  if (template instanceof HTMLTemplateElement && template.content.firstElementChild) {
    frameWrap = template.content.firstElementChild.cloneNode(true);
  } else {
    frameWrap = document.createElement('div');
    frameWrap.className = 'photo-frame-wrap profile-photo-component';
    frameWrap.innerHTML = `
      <div class="photo-glow" aria-hidden="true"></div>
      <div class="photo-border">
        <div class="photo-inner" data-photo-slot="">
          <img class="profile-img" width="1208" height="1756" decoding="async" />
        </div>
      </div>
    `;
  }

  frameWrap.classList.add(`profile-photo-component--${variant}`);
  frameWrap.classList.toggle('floating', Boolean(floating));

  const slot = frameWrap.querySelector('[data-photo-slot]');
  if (slot) slot.setAttribute('data-photo-slot', variant);

  const img = frameWrap.querySelector('img.profile-img');
  if (img) {
    img.src = PORTFOLIO_CONFIG.photoPath;
    img.alt = `${PORTFOLIO_CONFIG.fullName} — AI Developer Intern, Full Stack Developer, and Aspiring Data Analyst`;
    img.loading = loading === 'eager' ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    if (priority === 'high') {
      img.setAttribute('fetchpriority', 'high');
    } else {
      img.removeAttribute('fetchpriority');
    }
  }

  return frameWrap;
}

function attachProfilePhotoErrorHandler(slot, img) {
  if (!slot || !img || img.dataset.errorBound === 'true') return;
  img.dataset.errorBound = 'true';
  img.addEventListener('error', () => {
    img.remove();
    let fallback = slot.querySelector('.photo-fallback');
    if (!fallback) {
      fallback = document.createElement('div');
      fallback.className = 'photo-fallback';
      fallback.innerHTML = `
        <div class="photo-monogram" aria-hidden="true">GGH</div>
        <p style="font-size: 0.85rem; color: var(--text-muted);">Profile photo unavailable</p>
      `;
      slot.appendChild(fallback);
    }
    fallback.style.display = 'flex';
  });
}

function renderProfilePhotos() {
  const mounts = document.querySelectorAll('[data-profile-photo]');
  mounts.forEach((mount) => {
    const variant = mount.getAttribute('data-photo-variant') || 'hero';
    const floating = mount.getAttribute('data-photo-floating') === 'true';
    const loading = mount.getAttribute('data-photo-loading') || (variant === 'hero' ? 'eager' : 'lazy');
    const priority = mount.getAttribute('data-photo-priority') || (variant === 'hero' ? 'high' : 'auto');

    let frameWrap = mount.querySelector('.profile-photo-component');
    if (!frameWrap || !frameWrap.querySelector('img.profile-img')) {
      frameWrap = createProfilePhotoNode({ variant, floating, loading, priority });
      mount.innerHTML = '';
      mount.appendChild(frameWrap);
    }

    const slot = frameWrap.querySelector('[data-photo-slot]');
    const img = frameWrap.querySelector('img.profile-img');
    if (img) {
      if (!img.getAttribute('src')) {
        img.src = PORTFOLIO_CONFIG.photoPath;
      }
      attachProfilePhotoErrorHandler(slot, img);
    }
  });
}

const pdfDocPromiseCache = new Map();

async function getCachedPdfDocument(cert) {
  if (!cert || !cert.filePath) {
    throw new Error('Certificate PDF path is missing.');
  }
  if (!pdfDocPromiseCache.has(cert.id)) {
    const promise = (async () => {
      const [{ blob }, pdfjsLib] = await Promise.all([
        fetchValidatedCertificateBlob(cert),
        loadPdfJs(),
      ]);
      const data = new Uint8Array(await blob.arrayBuffer());
      return pdfjsLib.getDocument({ data }).promise;
    })().catch((err) => {
      pdfDocPromiseCache.delete(cert.id);
      throw err;
    });
    pdfDocPromiseCache.set(cert.id, promise);
  }
  return pdfDocPromiseCache.get(cert.id);
}

async function renderPdfPageOnCanvas(
  pdfDoc,
  pageNumber,
  canvas,
  cssScale,
  renderTokenCheck,
  responsive = false
) {
  const page = await pdfDoc.getPage(pageNumber);
  if (renderTokenCheck && !renderTokenCheck()) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssViewport = page.getViewport({ scale: cssScale });
  const renderViewport = page.getViewport({ scale: cssScale * dpr });

  canvas.width = Math.max(1, Math.floor(renderViewport.width));
  canvas.height = Math.max(1, Math.floor(renderViewport.height));
  if (responsive) {
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
  } else {
    canvas.style.width = `${Math.max(1, Math.floor(cssViewport.width))}px`;
    canvas.style.height = `${Math.max(1, Math.floor(cssViewport.height))}px`;
  }

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  await page.render({
    canvasContext: ctx,
    canvas,
    viewport: renderViewport,
  }).promise;
}

function sortCertificatesLatestFirst(list) {
  return [...list].sort((a, b) => {
    const aTime = a.sortDate ? Date.parse(a.sortDate) : -Infinity;
    const bTime = b.sortDate ? Date.parse(b.sortDate) : -Infinity;
    if (aTime !== bTime) return bTime - aTime;
    return Number(a.number) - Number(b.number);
  });
}

function renderSingleCertPreview(cert, previewContainer) {
  if (!cert || !previewContainer) return;

  const thumbPath = cert.thumbnailPath || cert.imagePath;
  if (thumbPath) {
    if (previewContainer.dataset.imageBound === 'true') return;

    const cardImg = document.createElement('img');
    const encodedThumb = encodeURI(thumbPath);
    let retried = false;

    cardImg.src = encodedThumb;
    cardImg.alt = `${cert.organization} — ${cert.title} (${cert.type})`;
    cardImg.className = 'cert-card-img';
    cardImg.loading = 'eager';
    cardImg.decoding = 'auto';

    previewContainer.innerHTML = '';
    previewContainer.appendChild(cardImg);
    previewContainer.classList.add('has-image');
    previewContainer.setAttribute('role', 'button');
    previewContainer.setAttribute('tabindex', '0');
    previewContainer.setAttribute('aria-label', `Open full-screen preview for ${cert.title}`);

    cardImg.addEventListener('load', () => {
      assetState.certificateThumbnails[cert.id] = true;
      if (cert.previewMode === 'image') {
        assetState.certificateImages[cert.id] = true;
      }
    });

    cardImg.addEventListener('error', () => {
      if (!retried) {
        retried = true;
        window.setTimeout(() => {
          const sep = encodedThumb.includes('?') ? '&' : '?';
          cardImg.src = `${encodedThumb}${sep}retry=1`;
        }, 450);
        return;
      }
      assetState.certificateThumbnails[cert.id] = false;
      if (cert.previewMode === 'image') {
        assetState.certificateImages[cert.id] = false;
      }
      previewContainer.classList.remove('has-image');
      previewContainer.innerHTML = `
        <div class="cert-placeholder">
          <div class="cert-placeholder-icon" aria-hidden="true">${cert.fileKind === 'pdf' ? 'PDF' : 'IMG'}</div>
          <p style="font-weight: 600; font-size: 0.85rem;">${escapeHtml(cert.fileName)}</p>
          <p style="font-size: 0.76rem; color: var(--text-muted); margin-top: 0.25rem;">
            Preview thumbnail unavailable. Click View Certificate below.
          </p>
        </div>
      `;
    });

    const openPreview = () => window.__openCertificateViewer?.(cert.id);
    previewContainer.addEventListener('click', openPreview);
    previewContainer.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPreview();
      }
    });
    previewContainer.dataset.imageBound = 'true';
    return;
  }

  previewContainer.innerHTML = `
    <div class="cert-placeholder">
      <div class="cert-placeholder-icon" aria-hidden="true">${cert.fileKind === 'pdf' ? 'PDF' : 'IMG'}</div>
      <p style="font-weight: 600; font-size: 0.85rem;">${escapeHtml(cert.fileName)}</p>
      <p style="font-size: 0.76rem; color: var(--text-muted); margin-top: 0.25rem;">
        Use View Certificate or Download below.
      </p>
    </div>
  `;
}

function initCertificatesDashboard() {
  const mount = document.getElementById('certifications-app');
  if (!mount) return;

  const sortedAll = sortCertificatesLatestFirst(CERTIFICATES);
  const kickerEl = document.querySelector('[data-certs-kicker]');
  if (kickerEl) {
    kickerEl.textContent = `Verified Credentials · ${String(sortedAll.length).padStart(2, '0')} Certificates`;
  }
  let activeCategory = 'All Certificates';
  let searchQuery = '';
  let previewObserver = null;

  const getCategoryCount = (cat) => {
    if (cat === 'All Certificates') return sortedAll.length;
    return sortedAll.filter((c) => c.categories.includes(cat)).length;
  };

  const getFilteredCertificates = () => {
    const q = searchQuery.trim().toLowerCase();
    return sortedAll.filter((cert) => {
      const matchesCat =
        activeCategory === 'All Certificates' || cert.categories.includes(activeCategory);
      if (!matchesCat) return false;
      if (!q) return true;
      const haystack = [
        cert.title,
        cert.organization,
        cert.type,
        cert.codeValue || '',
        cert.dateValue || '',
        ...cert.categories,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  };

  const observeLazyPreviews = (scope) => {
    if (previewObserver) {
      previewObserver.disconnect();
      previewObserver = null;
    }

    const containers = Array.from(scope.querySelectorAll('[data-cert-preview]'));
    containers.forEach((container) => {
      const id = container.getAttribute('data-cert-preview');
      const cert = id ? CERTIFICATES_MAP[id] : null;
      if (cert) {
        renderSingleCertPreview(cert, container);
      }
    });
  };

  const renderCardHtml = (cert) => {
    const primaryBadges = cert.categories
      .map((cat) => `<span class="cert-cat-badge">${escapeHtml(cat)}</span>`)
      .join('');
    const dateLine = cert.dateValue
      ? escapeHtml(cert.duration ? `${cert.dateValue} · ${cert.duration}` : cert.dateValue)
      : '';
    const dlLabel = cert.fileKind === 'webp' ? 'Download Image' : 'Download PDF';

    const codeBlock = cert.codeValue
      ? `
        <div>
          <dt>Certificate ID</dt>
          <dd class="cert-id-row">
            <span class="mono-tabular cert-id-code" title="${escapeHtml(cert.codeValue)}">${escapeHtml(cert.codeValue)}</span>
            <button
              type="button"
              class="btn btn-secondary btn-copy-inline"
              data-cert-copy-id="${escapeHtml(cert.codeValue)}"
              aria-label="Copy Certificate ID ${escapeHtml(cert.codeValue)}"
            >
              Copy
            </button>
          </dd>
        </div>
      `
      : '';

    const verifyBtn = cert.verifyUrl
      ? `
        <a
          href="${escapeHtml(cert.verifyUrl)}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-secondary btn-sm cert-verify-btn"
        >
          Verify Credential
        </a>
      `
      : '';

    return `
      <article class="glass-card cert-card" data-cert-card="${escapeHtml(cert.id)}" data-cert-categories="${escapeHtml(cert.categories.join('|'))}">
        <div class="cert-preview" data-cert-preview="${escapeHtml(cert.id)}"></div>
        <div class="cert-body">
          <div>
            <div class="cert-card-meta-top">
              <span class="cert-type-badge">${escapeHtml(cert.type)}</span>
              <span class="mono-tabular cert-num-badge">#${escapeHtml(cert.number)}</span>
            </div>
            <p class="cert-org-line">${escapeHtml(cert.organization)}</p>
            <h3 class="cert-title">${escapeHtml(cert.title)}</h3>
            <div class="cert-cat-badges">${primaryBadges}</div>
            ${
              dateLine || codeBlock
                ? `
                  <dl class="cert-meta-grid">
                    ${
                      dateLine
                        ? `<div><dt>${cert.duration && cert.dateValue && !cert.dateValue.includes('–') ? 'Completed' : 'Date'}</dt><dd class="mono-tabular">${dateLine}</dd></div>`
                        : ''
                    }
                    ${codeBlock}
                  </dl>
                `
                : ''
            }
          </div>
          <div class="cert-actions">
            <button type="button" class="btn btn-primary btn-sm" data-view-cert="${escapeHtml(cert.id)}">
              View Certificate
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-download-cert="${escapeHtml(cert.id)}">
              ${escapeHtml(dlLabel)}
            </button>
            ${verifyBtn}
          </div>
        </div>
      </article>
    `;
  };

  const renderGridOnly = () => {
    const gridWrap = mount.querySelector('[data-certs-results]');
    const countEl = mount.querySelector('[data-certs-showing-count]');
    if (!gridWrap) return;

    const filtered = getFilteredCertificates();
    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} of ${sortedAll.length} certificates`;
    }

    if (filtered.length === 0) {
      gridWrap.innerHTML = `
        <div class="glass-card certs-empty-state" role="status">
          <p class="certs-empty-title">No certificates match your filters</p>
          <p class="certs-empty-desc">Try clearing the search query or switching back to All Certificates.</p>
          <button type="button" class="btn btn-primary btn-sm" data-certs-reset>
            Show All Certificates
          </button>
        </div>
      `;
      return;
    }

    gridWrap.innerHTML = `<div class="certs-grid">${filtered.map(renderCardHtml).join('')}</div>`;
    observeLazyPreviews(gridWrap);
    observeRevealTargets(gridWrap);
  };

  const syncFilterButtons = () => {
    mount.querySelectorAll('[data-cert-filter]').forEach((btn) => {
      const cat = btn.getAttribute('data-cert-filter');
      const isActive = cat === activeCategory;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  };

  const renderShell = () => {
    mount.innerHTML = `
      <div class="certs-controls-panel">
        <div class="certs-toolbar-top">
          <div class="certs-summary">
            <span class="certs-total-val mono-tabular">${sortedAll.length}</span>
            <div>
              <p class="certs-summary-title">Total Certificates &amp; Achievements</p>
              <p class="certs-summary-sub" data-certs-showing-count>Showing ${sortedAll.length} of ${sortedAll.length} certificates · Sorted latest-first by verified dates</p>
            </div>
          </div>

          <div class="certs-search-actions">
            <div class="certs-search-wrap">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.3-4.3"></path>
              </svg>
              <input
                type="search"
                class="certs-search-input"
                data-certs-search
                placeholder="Search title, organization, or ID…"
                aria-label="Search certificates by title, organization, or credential ID"
                value="${escapeHtml(searchQuery)}"
              />
            </div>
            <button type="button" class="btn btn-secondary btn-xs" data-certs-show-all>
              Show All
            </button>
            <button type="button" class="btn btn-secondary btn-xs" data-certs-reset>
              Reset Filters
            </button>
          </div>
        </div>

        <div class="certs-filter-bar" role="group" aria-label="Filter certificates by category">
          ${CERTIFICATE_FILTERS.map((cat) => {
            const count = getCategoryCount(cat);
            const active = cat === activeCategory;
            return `
              <button
                type="button"
                class="certs-filter-btn${active ? ' is-active' : ''}"
                data-cert-filter="${escapeHtml(cat)}"
                aria-pressed="${String(active)}"
              >
                <span>${escapeHtml(cat)}</span>
                <span class="certs-filter-count mono-tabular">(${count})</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div data-certs-results></div>
    `;

    const searchInput = mount.querySelector('[data-certs-search]');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value || '';
        renderGridOnly();
      });
    }

    renderGridOnly();
  };

  mount.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    const filterBtn = target.closest('[data-cert-filter]');
    if (filterBtn) {
      activeCategory = filterBtn.getAttribute('data-cert-filter') || 'All Certificates';
      syncFilterButtons();
      renderGridOnly();
      return;
    }

    if (target.closest('[data-certs-show-all]') || target.closest('[data-certs-reset]')) {
      activeCategory = 'All Certificates';
      searchQuery = '';
      const searchInput = mount.querySelector('[data-certs-search]');
      if (searchInput) searchInput.value = '';
      syncFilterButtons();
      renderGridOnly();
      return;
    }

    const copyBtn = target.closest('[data-cert-copy-id]');
    if (copyBtn) {
      const value = copyBtn.getAttribute('data-cert-copy-id') || '';
      if (!value) return;
      const doneLabel = () => {
        const prev = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        window.setTimeout(() => {
          copyBtn.textContent = prev || 'Copy';
        }, 1600);
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(value).then(doneLabel).catch(() => {});
      } else {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          doneLabel();
        } catch {
          // Ignore clipboard errors
        }
        document.body.removeChild(ta);
      }
      return;
    }

    const viewBtn = target.closest('[data-view-cert]');
    if (viewBtn) {
      const id = viewBtn.getAttribute('data-view-cert');
      if (id) window.__openCertificateViewer?.(id);
      return;
    }

    const dlBtn = target.closest('[data-download-cert]');
    if (dlBtn) {
      e.preventDefault();
      const id = dlBtn.getAttribute('data-download-cert');
      const cert = id ? CERTIFICATES_MAP[id] : null;
      if (cert && window.__downloadCertificateSafely) {
        void window.__downloadCertificateSafely(cert, dlBtn);
      }
    }
  });

  renderShell();
}

/* --------------------------------------------------------------------------
   7. Certificate Viewer (PDF.js & Original PNG Modal) & Notice Modal
   -------------------------------------------------------------------------- */
function initModals() {
  const pdfModal = document.getElementById('cert-modal');
  const pdfModalPanel = document.getElementById('cert-modal-panel');
  const pdfTitle = document.getElementById('cert-modal-title');
  const pdfMeta = document.getElementById('cert-modal-meta');
  const pdfStage = document.getElementById('cert-modal-body');
  const pdfPagesWrap = document.getElementById('cert-modal-pages');
  const pdfStatusWrap = document.getElementById('cert-modal-status');
  const pdfDownloadBtn = document.getElementById('cert-modal-download');
  const pdfNewTabLink = document.getElementById('cert-modal-newtab');
  const pageNavGroup = document.getElementById('cert-page-nav-group');
  const prevPageBtn = document.getElementById('cert-prev-page');
  const nextPageBtn = document.getElementById('cert-next-page');
  const pageIndicator = document.getElementById('cert-page-indicator');
  const zoomOutBtn = document.getElementById('cert-zoom-out');
  const zoomInBtn = document.getElementById('cert-zoom-in');
  const zoomResetBtn = document.getElementById('cert-zoom-reset');
  const fitScreenBtn = document.getElementById('cert-fit-screen');
  const zoomLabel = document.getElementById('cert-zoom-label');
  const fullscreenBtn = document.getElementById('cert-fullscreen-btn');

  const noticeModal = document.getElementById('notice-modal');
  const noticeTitle = document.getElementById('notice-modal-title');
  const noticeBody = document.getElementById('notice-modal-body');
  const noticeAction = document.getElementById('notice-modal-action');
  const noticeWhatsapp = document.getElementById('notice-modal-whatsapp');
  const noticeOpenFile = document.getElementById('notice-modal-open-file');

  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 2.5;
  const ZOOM_STEP = 0.25;

  const viewerState = {
    cert: null,
    mode: 'pdf',
    pdfDoc: null,
    imageEl: null,
    imageBaseWidth: 0,
    zoom: 1,
    currentPage: 1,
    totalPages: 1,
    renderToken: 0,
    isRendering: false,
    isFullscreenFallback: false,
  };

  let fullscreenWanted = false;
  let nativeFullscreenEntered = false;

  const syncFullscreenButton = () => {
    if (!fullscreenBtn) return;
    const isNativeFs = Boolean(document.fullscreenElement && pdfModalPanel && document.fullscreenElement === pdfModalPanel);
    const isFs = fullscreenWanted || isNativeFs || viewerState.isFullscreenFallback;
    fullscreenBtn.setAttribute('aria-pressed', String(isFs));
    fullscreenBtn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    if (pdfModalPanel) {
      pdfModalPanel.classList.toggle('is-fullscreen', isFs);
    }
  };

  const exitFullscreenIfActive = async () => {
    fullscreenWanted = false;
    nativeFullscreenEntered = false;
    viewerState.isFullscreenFallback = false;
    if (pdfModalPanel) {
      pdfModalPanel.classList.remove('is-fullscreen');
    }
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore fullscreen exit errors in restricted iframes
      }
    }
    syncFullscreenButton();
  };

  const toggleFullscreen = async () => {
    if (!pdfModalPanel) return;
    const isNativeFs = Boolean(document.fullscreenElement === pdfModalPanel);

    if (fullscreenWanted || isNativeFs || viewerState.isFullscreenFallback) {
      await exitFullscreenIfActive();
      return;
    }

    fullscreenWanted = true;
    viewerState.isFullscreenFallback = true;
    syncFullscreenButton();

    if (typeof pdfModalPanel.requestFullscreen === 'function' && document.fullscreenEnabled) {
      try {
        await pdfModalPanel.requestFullscreen();
        if (!fullscreenWanted || !pdfModal?.classList.contains('open')) {
          viewerState.isFullscreenFallback = false;
          pdfModalPanel.classList.remove('is-fullscreen');
          if (document.fullscreenElement === pdfModalPanel) {
            await document.exitFullscreen().catch(() => {});
          }
          syncFullscreenButton();
          return;
        }
        if (document.fullscreenElement === pdfModalPanel) {
          nativeFullscreenEntered = true;
          viewerState.isFullscreenFallback = false;
        }
      } catch {
        // CSS .is-fullscreen fallback remains active when iframe restricts Fullscreen API
      }
    }

    syncFullscreenButton();
  };

  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', toggleFullscreen);
  }
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === pdfModalPanel) {
      if (!fullscreenWanted || !pdfModal?.classList.contains('open')) {
        nativeFullscreenEntered = false;
        viewerState.isFullscreenFallback = false;
        pdfModalPanel?.classList.remove('is-fullscreen');
        if (typeof document.exitFullscreen === 'function') {
          void document.exitFullscreen().catch(() => {});
        }
        syncFullscreenButton();
        return;
      }
      nativeFullscreenEntered = true;
    } else if (nativeFullscreenEntered) {
      nativeFullscreenEntered = false;
      fullscreenWanted = false;
      viewerState.isFullscreenFallback = false;
    }
    syncFullscreenButton();
    if (viewerState.mode === 'image' && viewerState.imageEl) {
      applyImageZoomDimensions();
    }
  });

  const setToolbarState = () => {
    const isImageMode = viewerState.mode === 'image';
    const hasContent = isImageMode ? Boolean(viewerState.imageEl) : Boolean(viewerState.pdfDoc);

    if (pageNavGroup) {
      pageNavGroup.hidden = isImageMode;
    }

    if (pageIndicator) {
      pageIndicator.textContent = hasContent
        ? `Page ${viewerState.currentPage} / ${viewerState.totalPages}`
        : 'Page 0 / 0';
    }
    if (zoomLabel) {
      zoomLabel.textContent = `${Math.round(viewerState.zoom * 100)}%`;
    }
    if (prevPageBtn) {
      prevPageBtn.disabled = isImageMode || !hasContent || viewerState.currentPage <= 1;
    }
    if (nextPageBtn) {
      nextPageBtn.disabled = isImageMode || !hasContent || viewerState.currentPage >= viewerState.totalPages;
    }
    if (zoomOutBtn) {
      zoomOutBtn.disabled = !hasContent || viewerState.zoom <= MIN_ZOOM || viewerState.isRendering;
    }
    if (zoomInBtn) {
      zoomInBtn.disabled = !hasContent || viewerState.zoom >= MAX_ZOOM || viewerState.isRendering;
    }
  };

  const showModalLoading = (message = 'Loading certificate…', asBanner = false) => {
    if (!pdfStatusWrap) return;
    pdfStatusWrap.hidden = false;
    pdfStatusWrap.classList.toggle('is-banner', asBanner);
    pdfStatusWrap.classList.remove('is-error');
    pdfStatusWrap.innerHTML = '';
    const spinner = document.createElement('span');
    spinner.className = 'btn-spinner cert-spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const text = document.createElement('p');
    text.style.fontSize = asBanner ? '0.82rem' : '0.9rem';
    text.style.color = 'var(--text-secondary)';
    text.textContent = message;
    pdfStatusWrap.append(spinner, text);
  };

  const showModalError = (cert, errorMessage, asBanner = false) => {
    if (!pdfStatusWrap) return;
    pdfStatusWrap.hidden = false;
    pdfStatusWrap.classList.toggle('is-banner', asBanner);
    pdfStatusWrap.classList.add('is-error');
    pdfStatusWrap.innerHTML = '';

    const title = document.createElement('p');
    title.style.fontWeight = '600';
    title.style.fontSize = asBanner ? '0.84rem' : '0.95rem';
    title.textContent = asBanner
      ? 'Showing high-resolution preview — original PDF could not be loaded right now'
      : 'Unable to load certificate preview';

    const desc = document.createElement('p');
    desc.style.fontSize = asBanner ? '0.78rem' : '0.85rem';
    desc.style.color = 'var(--text-secondary)';
    desc.textContent = errorMessage || `Could not load ${cert.fileName}.`;

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.flexWrap = 'wrap';
    actions.style.justifyContent = 'center';
    actions.style.gap = '0.5rem';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn btn-primary btn-xs';
    retryBtn.textContent = 'Retry Full PDF';
    retryBtn.addEventListener('click', () => {
      pdfDocPromiseCache.delete(cert.id);
      openCertificateViewer(cert.id);
    });

    const newTabLink = document.createElement('a');
    newTabLink.href = encodeURI(cert.filePath);
    newTabLink.target = '_blank';
    newTabLink.rel = 'noopener noreferrer';
    newTabLink.className = 'btn btn-secondary btn-xs';
    newTabLink.textContent = 'Open Original File';

    actions.append(retryBtn, newTabLink);
    pdfStatusWrap.append(title, desc, actions);
  };

  const hideModalStatus = () => {
    if (!pdfStatusWrap) return;
    pdfStatusWrap.hidden = true;
    pdfStatusWrap.classList.remove('is-banner', 'is-error');
    pdfStatusWrap.innerHTML = '';
  };

  const computeImageBaseWidth = (img) => {
    if (!pdfStage || !img) return 800;
    const natW = img.naturalWidth || 1600;
    const natH = img.naturalHeight || 1100;
    const availW = Math.max(260, (pdfStage.clientWidth || window.innerWidth) - 48);
    const availH = Math.max(240, (pdfStage.clientHeight || window.innerHeight - 120) - 64);
    const ratio = natW / natH;
    const widthFittedToHeight = availH * ratio;
    return Math.max(240, Math.floor(Math.min(natW, availW, widthFittedToHeight)));
  };

  const applyImageZoomDimensions = () => {
    const img = viewerState.imageEl;
    if (!img) return;
    const baseWidth = computeImageBaseWidth(img);
    viewerState.imageBaseWidth = baseWidth;
    const targetWidth = Math.max(200, Math.round(baseWidth * viewerState.zoom));
    img.style.width = `${targetWidth}px`;
    img.style.height = 'auto';
    setToolbarState();
  };

  const renderModalImage = async (cert, openToken, overrideSrc = null, keepStatus = false) => {
    if (!pdfPagesWrap || !pdfStage) return;

    const srcPath = overrideSrc || cert.imagePath || cert.thumbnailPath;
    if (!srcPath) {
      throw new Error(`No preview image available for ${cert.fileName}.`);
    }

    const pageCard = document.createElement('div');
    pageCard.className = 'cert-modal-page-card is-active';

    const img = document.createElement('img');
    img.className = 'cert-modal-page-img';
    img.alt = `${cert.organization} ${cert.title} Certificate — ${PORTFOLIO_CONFIG.fullName}`;
    img.decoding = 'async';

    const caption = document.createElement('span');
    caption.className = 'cert-modal-page-caption mono-tabular';
    caption.textContent = `${cert.organization}${cert.codeValue ? ` · Certificate ID: ${cert.codeValue}` : ` · ${cert.type}`}`;

    pageCard.append(img, caption);

    await new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Could not load ${srcPath}.`));
      img.src = encodeURI(srcPath);
      if (img.complete && img.naturalWidth > 0) {
        resolve();
      }
    });

    if (openToken !== viewerState.renderToken) return;

    pdfPagesWrap.innerHTML = '';
    pdfPagesWrap.appendChild(pageCard);
    viewerState.imageEl = img;
    viewerState.isRendering = false;
    applyImageZoomDimensions();
    if (!keepStatus) {
      hideModalStatus();
    }
  };

  const updateActivePageHighlight = () => {
    if (!pdfPagesWrap) return;
    const pageCards = pdfPagesWrap.querySelectorAll('.cert-modal-page-card');
    pageCards.forEach((card) => {
      const pageNum = Number(card.getAttribute('data-pdf-page'));
      card.classList.toggle('is-active', pageNum === viewerState.currentPage);
    });
  };

  const scrollToPage = (pageNum) => {
    if (!pdfPagesWrap || viewerState.mode !== 'pdf' || !viewerState.pdfDoc) return;
    const clamped = Math.min(Math.max(1, pageNum), viewerState.totalPages);
    viewerState.currentPage = clamped;
    setToolbarState();
    updateActivePageHighlight();

    const target = pdfPagesWrap.querySelector(`[data-pdf-page="${clamped}"]`);
    if (target) {
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  const renderModalPages = async () => {
    const { pdfDoc, cert } = viewerState;
    if (!pdfDoc || !pdfPagesWrap || !pdfStage) return;

    const myToken = ++viewerState.renderToken;
    viewerState.isRendering = true;
    setToolbarState();

    if (pdfPagesWrap.childElementCount === 0) {
      showModalLoading('Rendering certificate pages…');
    }

    try {
      const firstPage = await pdfDoc.getPage(1);
      if (myToken !== viewerState.renderToken) return;

      const unscaled = firstPage.getViewport({ scale: 1 });
      const stageWidth = Math.max(280, (pdfStage.clientWidth || window.innerWidth) - 48);
      const fitScale = Math.min(1.5, stageWidth / unscaled.width);
      const effectiveScale = fitScale * viewerState.zoom;

      const fragment = document.createDocumentFragment();
      const canvasEntries = [];

      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
        const pageCard = document.createElement('div');
        pageCard.className = 'cert-modal-page-card';
        pageCard.setAttribute('data-pdf-page', String(pageNum));
        if (pageNum === viewerState.currentPage) {
          pageCard.classList.add('is-active');
        }

        const canvas = document.createElement('canvas');
        canvas.className = 'cert-modal-page-canvas';
        canvas.setAttribute('aria-label', `${cert.title} — Page ${pageNum} of ${pdfDoc.numPages}`);

        const caption = document.createElement('span');
        caption.className = 'cert-modal-page-caption mono-tabular';
        caption.textContent = `Page ${pageNum} of ${pdfDoc.numPages}`;

        pageCard.append(canvas, caption);
        fragment.appendChild(pageCard);
        canvasEntries.push({ pageNum, canvas });
      }

      pdfPagesWrap.innerHTML = '';
      pdfPagesWrap.appendChild(fragment);

      for (const entry of canvasEntries) {
        if (myToken !== viewerState.renderToken) return;
        await renderPdfPageOnCanvas(
          pdfDoc,
          entry.pageNum,
          entry.canvas,
          effectiveScale,
          () => myToken === viewerState.renderToken
        );
      }

      if (myToken === viewerState.renderToken) {
        hideModalStatus();
      }
    } catch (err) {
      if (myToken === viewerState.renderToken && cert) {
        pdfPagesWrap.innerHTML = '';
        showModalError(cert, err?.message || 'Unable to render certificate pages.');
      }
    } finally {
      if (myToken === viewerState.renderToken) {
        viewerState.isRendering = false;
        setToolbarState();
      }
    }
  };

  const applyZoomDelta = (delta) => {
    const isImageMode = viewerState.mode === 'image';
    const hasContent = isImageMode ? Boolean(viewerState.imageEl) : Boolean(viewerState.pdfDoc);
    if (!hasContent || viewerState.isRendering) return;

    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((viewerState.zoom + delta).toFixed(2))));
    if (nextZoom === viewerState.zoom) return;

    viewerState.zoom = nextZoom;
    if (isImageMode) {
      applyImageZoomDimensions();
    } else {
      renderModalPages();
    }
  };

  const closeAllModals = () => {
    viewerState.renderToken += 1;
    viewerState.cert = null;
    viewerState.pdfDoc = null;
    viewerState.imageEl = null;
    viewerState.isRendering = false;
    document.body.style.overflow = '';
    document.body.classList.remove('modal-open');
    void exitFullscreenIfActive();

    if (pdfModal) {
      pdfModal.classList.remove('open');
      if (pdfPagesWrap) pdfPagesWrap.innerHTML = '';
      hideModalStatus();
    }
    if (noticeModal) noticeModal.classList.remove('open');
  };

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });

  [pdfModal, noticeModal].forEach((backdrop) => {
    if (!backdrop) return;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  window.addEventListener('keydown', (e) => {
    const certOpen = Boolean(pdfModal && pdfModal.classList.contains('open'));
    const noticeOpen = Boolean(noticeModal && noticeModal.classList.contains('open'));

    if (e.key === 'Escape') {
      if (!certOpen && !noticeOpen) return;
      if (document.fullscreenElement || viewerState.isFullscreenFallback) {
        void exitFullscreenIfActive();
        return;
      }
      closeAllModals();
      return;
    }
    if (!certOpen) return;

    if (e.key === 'ArrowRight' && viewerState.mode === 'pdf') {
      e.preventDefault();
      scrollToPage(viewerState.currentPage + 1);
    } else if (e.key === 'ArrowLeft' && viewerState.mode === 'pdf') {
      e.preventDefault();
      scrollToPage(viewerState.currentPage - 1);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      applyZoomDelta(ZOOM_STEP);
    } else if (e.key === '-') {
      e.preventDefault();
      applyZoomDelta(-ZOOM_STEP);
    } else if (e.key === '0') {
      e.preventDefault();
      resetZoom();
    } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      void toggleFullscreen();
    }
  });

  const resetZoom = () => {
    const isImageMode = viewerState.mode === 'image';
    const hasContent = isImageMode ? Boolean(viewerState.imageEl) : Boolean(viewerState.pdfDoc);
    if (!hasContent || viewerState.isRendering) return;
    viewerState.zoom = 1;
    if (isImageMode) {
      applyImageZoomDimensions();
    } else {
      renderModalPages();
    }
    if (pdfStage) pdfStage.scrollTop = 0;
  };

  window.addEventListener(
    'resize',
    () => {
      if (pdfModal && pdfModal.classList.contains('open') && viewerState.mode === 'image' && viewerState.imageEl) {
        applyImageZoomDimensions();
      }
    },
    { passive: true }
  );

  if (prevPageBtn) {
    prevPageBtn.addEventListener('click', () => scrollToPage(viewerState.currentPage - 1));
  }
  if (nextPageBtn) {
    nextPageBtn.addEventListener('click', () => scrollToPage(viewerState.currentPage + 1));
  }
  if (zoomOutBtn) {
    zoomOutBtn.addEventListener('click', () => applyZoomDelta(-ZOOM_STEP));
  }
  if (zoomInBtn) {
    zoomInBtn.addEventListener('click', () => applyZoomDelta(ZOOM_STEP));
  }
  if (zoomResetBtn) {
    zoomResetBtn.addEventListener('click', resetZoom);
  }
  if (fitScreenBtn) {
    fitScreenBtn.addEventListener('click', resetZoom);
  }

  if (pdfStage) {
    let scrollRaf = 0;
    pdfStage.addEventListener(
      'scroll',
      () => {
        if (scrollRaf || viewerState.mode !== 'pdf' || !viewerState.pdfDoc || !pdfPagesWrap) return;
        scrollRaf = window.requestAnimationFrame(() => {
          scrollRaf = 0;
          const stageTop = pdfStage.getBoundingClientRect().top;
          const cards = Array.from(pdfPagesWrap.querySelectorAll('.cert-modal-page-card'));
          let closestPage = viewerState.currentPage;
          let smallestDist = Infinity;

          cards.forEach((card) => {
            const rect = card.getBoundingClientRect();
            const dist = Math.abs(rect.top - stageTop - 24);
            if (dist < smallestDist) {
              smallestDist = dist;
              closestPage = Number(card.getAttribute('data-pdf-page')) || 1;
            }
          });

          if (closestPage !== viewerState.currentPage) {
            viewerState.currentPage = closestPage;
            setToolbarState();
            updateActivePageHighlight();
          }
        });
      },
      { passive: true }
    );
  }

  const openNotice = (title, messageText, showContactButtons = false, openFileUrl = '') => {
    if (!noticeModal || !noticeTitle || !noticeBody) return;
    noticeTitle.textContent = title;
    noticeBody.textContent = messageText;
    if (noticeAction) {
      noticeAction.style.display = showContactButtons ? 'inline-flex' : 'none';
    }
    if (noticeWhatsapp) {
      noticeWhatsapp.style.display = showContactButtons ? 'inline-flex' : 'none';
    }
    if (noticeOpenFile) {
      if (openFileUrl && openFileUrl.startsWith('/assets/')) {
        noticeOpenFile.href = openFileUrl;
        noticeOpenFile.style.display = 'inline-flex';
      } else {
        noticeOpenFile.style.display = 'none';
        noticeOpenFile.removeAttribute('href');
      }
    }
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    noticeModal.classList.add('open');
  };

  const triggerDownload = async (cert, buttonEl = null) => {
    const prevText = buttonEl ? buttonEl.textContent : '';
    if (buttonEl) {
      buttonEl.disabled = true;
      buttonEl.textContent = 'Validating…';
    }
    try {
      await safeDownloadCertificate(cert);
    } catch (err) {
      openNotice(
        'Certificate Download Blocked',
        err?.message || `Unable to verify and download ${cert.fileName}. Please try again later.`,
        false,
        cert.filePath ? encodeURI(cert.filePath) : ''
      );
    } finally {
      if (buttonEl) {
        buttonEl.disabled = false;
        buttonEl.textContent = prevText || (cert.fileKind === 'webp' ? 'Download Image' : 'Download PDF');
      }
    }
  };

  const openCertificateViewer = async (certId) => {
    const cert = PORTFOLIO_CONFIG.certificates[certId];
    if (!cert) return;

    const isImageMode = cert.previewMode === 'image' && Boolean(cert.imagePath);
    const hasThumb = !isImageMode && Boolean(cert.thumbnailPath);

    if (!pdfModal || !pdfTitle || !pdfMeta || !pdfPagesWrap) return;

    viewerState.renderToken += 1;
    const openToken = viewerState.renderToken;
    viewerState.cert = cert;
    viewerState.mode = isImageMode ? 'image' : hasThumb ? 'image' : 'pdf';
    viewerState.pdfDoc = null;
    viewerState.imageEl = null;
    viewerState.imageBaseWidth = 0;
    viewerState.zoom = 1;
    viewerState.currentPage = 1;
    viewerState.totalPages = cert.expectedPages || 1;
    viewerState.isRendering = true;
    viewerState.isFullscreenFallback = false;
    syncFullscreenButton();

    pdfTitle.textContent = cert.title;
    const metaParts = [cert.organization];
    if (cert.dateValue) metaParts.push(cert.dateValue);
    if (cert.duration && (!cert.dateValue || !cert.dateValue.includes('–'))) metaParts.push(cert.duration);
    if (cert.codeValue) metaParts.push(`ID: ${cert.codeValue}`);
    metaParts.push(cert.type);
    pdfMeta.textContent = metaParts.join(' · ');

    if (pdfNewTabLink) {
      pdfNewTabLink.href = encodeURI(cert.filePath);
    }
    if (pdfDownloadBtn) {
      pdfDownloadBtn.textContent = cert.fileKind === 'webp' ? 'Download Image' : 'Download PDF';
      pdfDownloadBtn.onclick = () => {
        void triggerDownload(cert, pdfDownloadBtn);
      };
    }

    pdfPagesWrap.innerHTML = '';
    setToolbarState();
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    pdfModal.classList.add('open');
    if (pdfStage) pdfStage.scrollTop = 0;

    let thumbDisplayed = false;
    if (hasThumb) {
      showModalLoading('Loading full original PDF…', true);
      try {
        await renderModalImage(cert, openToken, cert.thumbnailPath, true);
        if (openToken !== viewerState.renderToken) return;
        thumbDisplayed = true;
      } catch {
        // Proceed directly to loading original PDF if thumbnail fails
      }
    } else {
      showModalLoading(isImageMode ? 'Loading certificate image…' : 'Loading certificate PDF…', false);
    }

    try {
      if (isImageMode) {
        await renderModalImage(cert, openToken);
      } else {
        const pdfDoc = await getCachedPdfDocument(cert);
        if (openToken !== viewerState.renderToken) return;

        viewerState.mode = 'pdf';
        viewerState.imageEl = null;
        viewerState.pdfDoc = pdfDoc;
        viewerState.totalPages = pdfDoc.numPages;
        viewerState.currentPage = 1;
        setToolbarState();
        await renderModalPages();
      }
    } catch (err) {
      if (openToken === viewerState.renderToken) {
        viewerState.isRendering = false;
        if (thumbDisplayed && viewerState.imageEl) {
          viewerState.mode = 'image';
          setToolbarState();
          showModalError(cert, err?.message || `Unable to load ${cert.fileName}.`, true);
        } else {
          setToolbarState();
          showModalError(cert, err?.message || `Unable to load ${cert.fileName}.`, false);
        }
      }
    }
  };

  // Bind existing static triggers outside #certifications-app (e.g., Experience section EDU TANTR button)
  document.querySelectorAll('[data-view-cert]').forEach((btn) => {
    if (btn.closest('#certifications-app')) return;
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-view-cert');
      if (id) openCertificateViewer(id);
    });
  });

  document.querySelectorAll('[data-download-cert]').forEach((btn) => {
    if (btn.closest('#certifications-app')) return;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const id = btn.getAttribute('data-download-cert');
      const cert = id ? PORTFOLIO_CONFIG.certificates[id] : null;
      if (cert) void triggerDownload(cert, btn);
    });
  });

  window.__openCertificateViewer = openCertificateViewer;
  window.__downloadCertificateSafely = triggerDownload;
  window.__validateCertificateResponse = validateCertificateResponse;
  window.__validateBinarySignature = validateBinarySignature;
  window.__isLikelyHtmlResponse = isLikelyHtmlResponse;
  window.__openPortfolioNotice = openNotice;
}

function sanitizeResumeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/assets/')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return '';
    return encodeURI(trimmed);
  }
  return sanitizeExternalUrl(trimmed);
}

function getResumeTargetUrl(url, mode) {
  const safeUrl = sanitizeResumeUrl(url);
  if (!safeUrl) return '';
  if (mode === 'download') {
    try {
      const parsed = new URL(safeUrl);
      const isGoogleDriveHost =
        parsed.hostname === 'drive.google.com' || parsed.hostname.endsWith('.drive.google.com');
      if (isGoogleDriveHost) {
        const pathMatch = parsed.pathname.match(/^\/file\/d\/([^/?#]+)/i);
        if (pathMatch && pathMatch[1]) {
          return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(pathMatch[1])}`;
        }
        const idParam = parsed.searchParams.get('id');
        if (idParam) {
          return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(idParam)}`;
        }
      }
    } catch {
      // Relative path or non-Google Drive URL
    }
  }
  return safeUrl;
}

function wireResumeActions() {
  const resumeTriggers = document.querySelectorAll('[data-resume-action]');
  const safeResume = sanitizeResumeUrl(assetState.resumeUrl);

  resumeTriggers.forEach((el) => {
    const mode = el.getAttribute('data-resume-action') === 'download' ? 'download' : 'view';
    if (safeResume && el.tagName === 'A') {
      const targetUrl = getResumeTargetUrl(safeResume, mode);
      el.setAttribute('href', targetUrl);
      if (safeResume.startsWith('/assets/') && mode === 'download') {
        el.setAttribute('download', 'Guruvu_Galla_Hari_Resume.pdf');
        el.removeAttribute('target');
      } else {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    }

    if (el.dataset.resumeBound === 'true') return;
    el.dataset.resumeBound = 'true';

    el.addEventListener('click', (e) => {
      const currentResume = sanitizeResumeUrl(assetState.resumeUrl);
      if (currentResume) {
        el.setAttribute('href', getResumeTargetUrl(currentResume, mode));
        if (!currentResume.startsWith('/assets/') || mode !== 'download') {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
        return;
      }
      e.preventDefault();
      if (typeof window.__openPortfolioNotice === 'function') {
        window.__openPortfolioNotice(
          'Resume Available on Request',
          'You can request the latest copy of Guruvu Galla Hari’s resume directly via Email or WhatsApp using the options below.',
          true
        );
      }
    });
  });
}

/* --------------------------------------------------------------------------
   8. Real Public GitHub API Integration (Dual Independent Profiles)
   -------------------------------------------------------------------------- */
const GITHUB_CACHE_PREFIX = 'ggh-github-cache-v2:';
const GITHUB_INITIAL_CACHE_TTL_MS = 60 * 1000; // 1 min soft cache on quick page reloads
const GITHUB_AUTO_REFRESH_MS = 5 * 60 * 1000; // Auto-refresh every 5 minutes

function sanitizeExternalUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return '';
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function cleanGitHubMarkdown(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\r\n/g, ' ')
    .replace(/[#*_`~>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sortRepositoriesByUpdated(repos) {
  if (!Array.isArray(repos)) return [];
  return [...repos].sort((a, b) => {
    const dateA = new Date(a.pushed_at || a.updated_at || 0).getTime();
    const dateB = new Date(b.pushed_at || b.updated_at || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;

    const starsDiff = (Number(b.stargazers_count) || 0) - (Number(a.stargazers_count) || 0);
    if (starsDiff !== 0) return starsDiff;

    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

function computeGitHubSummary(user, repos) {
  const safeRepos = Array.isArray(repos) ? repos : [];
  const sortedRepos = sortRepositoriesByUpdated(safeRepos);

  const totalStars = safeRepos.reduce((sum, repo) => sum + (Number(repo.stargazers_count) || 0), 0);
  const totalForks = safeRepos.reduce((sum, repo) => sum + (Number(repo.forks_count) || 0), 0);

  const languageCounts = new Map();
  safeRepos.forEach((repo) => {
    if (repo.language) {
      languageCounts.set(repo.language, (languageCounts.get(repo.language) || 0) + 1);
    }
  });
  const topLanguages = Array.from(languageCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([language, count]) => ({ language, count }));

  return {
    user,
    sortedRepos,
    totalStars,
    totalForks,
    topLanguages,
  };
}

function readGitHubCache(username) {
  try {
    const raw = window.localStorage.getItem(`${GITHUB_CACHE_PREFIX}${username}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.user || !Array.isArray(parsed.repos)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeGitHubCache(username, user, repos) {
  try {
    window.localStorage.setItem(
      `${GITHUB_CACHE_PREFIX}${username}`,
      JSON.stringify({
        fetchedAt: Date.now(),
        user,
        repos,
      })
    );
  } catch {
    // localStorage unavailable
  }
}

function formatGitHubResetTime(resetHeader) {
  const epochSec = Number(resetHeader);
  if (!Number.isFinite(epochSec) || epochSec <= 0) return '';
  try {
    return new Date(epochSec * 1000).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

async function fetchGitHubProfileAndRepos(username, forceRefresh = false) {
  const cached = readGitHubCache(username);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < GITHUB_INITIAL_CACHE_TTL_MS) {
    return { user: cached.user, repos: cached.repos, fetchedAt: cached.fetchedAt, fromCache: true };
  }

  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), 10000);

  try {
    // Prefer backend caching proxy (/api/github-profile) when available
    try {
      const apiResult = await apiClient.getGitHubProfile(username, forceRefresh, {
        timeoutMs: 10000,
      });
      if (apiResult.ok && apiResult.data && apiResult.data.ok && apiResult.data.user) {
        const fetchedAt = Date.parse(apiResult.data.fetchedAt) || Date.now();
        const repos = Array.isArray(apiResult.data.repos) ? apiResult.data.repos : [];
        writeGitHubCache(username, apiResult.data.user, repos);
        return {
          user: apiResult.data.user,
          repos,
          fetchedAt,
          fromCache: Boolean(apiResult.data.fromCache),
          reposFailed: false,
          ...(apiResult.data.staleWarning ? { staleWarning: apiResult.data.staleWarning } : {}),
        };
      }
      if (apiResult.status === 429 && cached) {
        return {
          user: cached.user,
          repos: cached.repos,
          fetchedAt: cached.fetchedAt,
          fromCache: true,
          staleWarning: 'GitHub public API rate limit reached temporarily. Showing last cached snapshot.',
        };
      }
    } catch {
      // Fall back to direct public GitHub API if backend proxy is unavailable
    }

    const headers = { Accept: 'application/vnd.github+json' };
    const fetchOpts = {
      headers,
      cache: forceRefresh ? 'no-store' : 'no-cache',
      signal: controller.signal,
    };

    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, fetchOpts),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&direction=desc&per_page=100`,
        fetchOpts
      ),
    ]);

    const rateLimited =
      userRes.status === 403 ||
      userRes.status === 429 ||
      reposRes.status === 403 ||
      reposRes.status === 429;

    if (!userRes.ok) {
      const resetAt = formatGitHubResetTime(userRes.headers.get('x-ratelimit-reset'));
      const rateMsg = resetAt
        ? `GitHub public API rate limit reached (resets around ${resetAt}).`
        : 'GitHub public API rate limit reached temporarily. Please try again in a few minutes.';

      if (cached) {
        return {
          user: cached.user,
          repos: cached.repos,
          fetchedAt: cached.fetchedAt,
          fromCache: true,
          staleWarning: rateLimited
            ? `${rateMsg} Showing last cached snapshot.`
            : `Unable to refresh from GitHub (HTTP ${userRes.status}); showing last cached snapshot.`,
        };
      }
      throw new Error(rateLimited ? rateMsg : `Unable to reach GitHub API (HTTP ${userRes.status}).`);
    }

    const user = await userRes.json();
    let repos = [];
    let staleWarning = '';
    let reposFailed = false;

    if (reposRes.ok) {
      const parsedRepos = await reposRes.json();
      repos = Array.isArray(parsedRepos) ? parsedRepos : [];
    } else if (cached && Array.isArray(cached.repos)) {
      repos = cached.repos;
      staleWarning = rateLimited
        ? 'GitHub repository list hit API rate limit; showing last cached repositories.'
        : `Could not refresh repository list (HTTP ${reposRes.status}); showing cached repositories.`;
    } else {
      reposFailed = true;
      staleWarning = rateLimited
        ? 'GitHub repository list hit API rate limit temporarily. Try refreshing in a few minutes.'
        : `Could not load public repositories right now (HTTP ${reposRes.status}). Try refreshing shortly.`;
    }

    const fetchedAt = Date.now();
    if (!reposFailed) {
      writeGitHubCache(username, user, repos);
    }

    return {
      user,
      repos,
      fetchedAt,
      fromCache: false,
      reposFailed,
      ...(staleWarning ? { staleWarning } : {}),
    };
  } catch (err) {
    if (cached) {
      return {
        user: cached.user,
        repos: cached.repos,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        staleWarning: 'Network issue reaching GitHub; showing last cached profile data.',
      };
    }
    if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
      throw new Error('Request to GitHub API timed out. Please try refreshing.');
    }
    throw err;
  } finally {
    window.clearTimeout(timerId);
  }
}

async function initGitHub() {
  const profiles = Array.isArray(PORTFOLIO_CONFIG.githubProfiles)
    ? PORTFOLIO_CONFIG.githubProfiles
    : [];
  if (profiles.length === 0) return;

  const esc = escapeHtml;

  const formatShortDate = (isoDate) => {
    if (!isoDate) return '—';
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatMonthYear = (isoDate) => {
    if (!isoDate) return '';
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const renderSkeleton = (container, username) => {
    container.innerHTML = `
      <div class="github-skeleton" aria-label="Loading public GitHub profile and repositories for ${esc(username)}">
        <div class="github-skeleton-row">
          <div class="skeleton-box skeleton-avatar"></div>
          <div style="flex: 1; display: grid; gap: 0.5rem;">
            <div class="skeleton-box" style="width: 12rem; height: 1.15rem;"></div>
            <div class="skeleton-box" style="width: 18rem; max-width: 100%; height: 0.85rem;"></div>
          </div>
        </div>
        <div class="github-stats-grid">
          <div class="skeleton-box" style="height: 4.5rem;"></div>
          <div class="skeleton-box" style="height: 4.5rem;"></div>
          <div class="skeleton-box" style="height: 4.5rem;"></div>
          <div class="skeleton-box" style="height: 4.5rem;"></div>
        </div>
        <div class="skeleton-box" style="height: 6.5rem;"></div>
      </div>
    `;
  };

  const controllers = profiles
    .map((profile) => {
      const container = document.getElementById(profile.containerId);
      if (!container) return null;

      let isLoading = false;
      let expandedRepos = false;
      let lastPayload = null;

      const setRefreshButtonLoading = (loading) => {
        const btn = container.querySelector('[data-github-refresh]');
        if (!btn) return;
        btn.disabled = loading;
        btn.classList.toggle('is-loading', loading);
        btn.setAttribute('aria-busy', loading ? 'true' : 'false');
        const label = btn.querySelector('.github-refresh-label');
        if (label) {
          label.textContent = loading ? 'Refreshing...' : 'Refresh';
        }
      };

      const renderProfileCard = (payload) => {
        lastPayload = payload;
        const { user, repos, fetchedAt, staleWarning, reposFailed } = payload;
        const summary = computeGitHubSummary(user, repos);
        const cleanBio = cleanGitHubMarkdown(user.bio);
        const memberSince = formatMonthYear(user.created_at);
        const avatarUrl = sanitizeExternalUrl(user.avatar_url);
        const profileUrl = sanitizeExternalUrl(user.html_url) || profile.url;
        const displayName = (user.name || user.login || profile.username).trim();

        const languagesHtml =
          summary.topLanguages.length > 0
            ? `<div class="github-languages-row">
                ${summary.topLanguages
                  .slice(0, 6)
                  .map(
                    ({ language, count }) =>
                      `<span class="github-lang-tag mono-tabular">${esc(language)} &middot; ${count}</span>`
                  )
                  .join('')}
              </div>`
            : '';

        const totalRepoCount = summary.sortedRepos.length;
        const visibleLimit = expandedRepos ? totalRepoCount : 6;
        const displayedRepos = summary.sortedRepos.slice(0, visibleLimit);
        const hasMoreRepos = totalRepoCount > 6;

        const reposHtml =
          displayedRepos.length > 0
            ? `
              <div class="github-repos-block">
                <div class="github-subhead-row">
                  <h4 class="github-repos-heading">
                    Public Repositories
                    <span class="mono-tabular github-repos-count">(${displayedRepos.length} of ${Math.max(Number(user.public_repos) || 0, totalRepoCount)})</span>
                  </h4>
                  ${languagesHtml}
                </div>
                <div class="repos-grid">
                  ${displayedRepos
                    .map((repo, index) => {
                      const repoUrl = sanitizeExternalUrl(repo.html_url) || profileUrl;
                      const updated = formatShortDate(repo.pushed_at || repo.updated_at);
                      const isLatest = index === 0;
                      return `
                        <a href="${esc(repoUrl)}" target="_blank" rel="noopener noreferrer" class="repo-card">
                          <div>
                            <div class="repo-title-row">
                              <strong class="repo-name">${esc(repo.name)}</strong>
                              ${isLatest ? '<span class="repo-badge">Latest</span>' : ''}
                            </div>
                            <p class="repo-desc">${esc(repo.description || `Public ${repo.language || 'GitHub'} repository.`)}</p>
                          </div>
                          <div class="repo-footer mono-tabular">
                            <span>${esc(repo.language || 'No language')}${updated !== '—' ? ` &middot; Updated ${esc(updated)}` : ''}</span>
                            <span>★ ${Number(repo.stargazers_count) || 0}</span>
                          </div>
                        </a>
                      `;
                    })
                    .join('')}
                </div>
                ${
                  hasMoreRepos
                    ? `<div class="github-repos-toggle-row">
                        <button type="button" class="btn btn-secondary btn-xs" data-github-toggle-repos>
                          ${expandedRepos ? 'Show Fewer Repositories' : `Show All ${totalRepoCount} Public Repositories`}
                        </button>
                      </div>`
                    : ''
                }
              </div>
            `
            : reposFailed
              ? `
                <div class="github-empty-repos">
                  <p class="github-empty-title">Unable to load repositories right now</p>
                  <p class="github-empty-desc">
                    The GitHub repository list for <strong>@${esc(user.login || profile.username)}</strong> could not be loaded. Click <strong>Refresh</strong> or open the GitHub profile directly.
                  </p>
                </div>
              `
              : `
                <div class="github-empty-repos">
                  <p class="github-empty-title">No public repositories published yet</p>
                  <p class="github-empty-desc">
                    Newly created or updated public repositories on <strong>@${esc(user.login || profile.username)}</strong> will appear here automatically after refresh.
                  </p>
                </div>
              `;

        const updatedTime = new Date(fetchedAt).toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        });

        const warningBannerHtml = staleWarning
          ? `<p class="github-rate-warning" role="status">${esc(staleWarning)}</p>`
          : '';

        container.innerHTML = `
          <div class="github-profile-row">
            <div class="github-user-info">
              ${
                avatarUrl
                  ? `<img src="${esc(avatarUrl)}" alt="GitHub avatar for ${esc(user.login || profile.username)}" class="github-avatar" width="60" height="60" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`
                  : ''
              }
              <div class="github-user-meta">
                <p class="github-account-role">${esc(profile.label)}${memberSince ? ` &middot; <span class="mono-tabular">Since ${esc(memberSince)}</span>` : ''}</p>
                <h3 class="github-user-title">
                  <a href="${esc(profileUrl)}" target="_blank" rel="noopener noreferrer">${esc(displayName)}</a>
                </h3>
                <p class="mono-tabular github-handle">@${esc(user.login || profile.username)} &middot; github.com/${esc(user.login || profile.username)}</p>
                ${cleanBio ? `<p class="github-bio">${esc(cleanBio)}</p>` : ''}
              </div>
            </div>

            <div class="github-card-actions">
              <button
                type="button"
                class="btn btn-secondary btn-sm github-refresh-btn"
                data-github-refresh="${esc(profile.username)}"
                aria-label="Refresh GitHub data for ${esc(profile.username)}"
              >
                <svg class="github-refresh-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36"></path>
                  <path d="M21 3v6h-6"></path>
                </svg>
                <span class="github-refresh-label">Refresh</span>
              </button>
              <a
                href="${esc(profileUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn-primary btn-sm"
              >
                View GitHub Profile
              </a>
            </div>
          </div>

          ${warningBannerHtml}

          <div class="github-stats-grid mono-tabular">
            <div class="github-stat-box">
              <span class="github-stat-label">Public Repos</span>
              <span class="github-stat-val">${Number(user.public_repos) || 0}</span>
              <span class="github-stat-hint">Published repositories</span>
            </div>
            <div class="github-stat-box">
              <span class="github-stat-label">Followers</span>
              <span class="github-stat-val">${Number(user.followers) || 0}</span>
              <span class="github-stat-hint">GitHub followers</span>
            </div>
            <div class="github-stat-box">
              <span class="github-stat-label">Following</span>
              <span class="github-stat-val">${Number(user.following) || 0}</span>
              <span class="github-stat-hint">Accounts followed</span>
            </div>
            <div class="github-stat-box">
              <span class="github-stat-label">Total Stars</span>
              <span class="github-stat-val">★ ${summary.totalStars}</span>
              <span class="github-stat-hint">${summary.totalForks} forks across public repos</span>
            </div>
          </div>

          ${reposHtml}

          <div class="github-meta-footer mono-tabular">
            <span>Synced from GitHub API &middot; ${esc(updatedTime)} &middot; Auto-refreshes every 5 min</span>
            <a href="${esc(profileUrl)}" target="_blank" rel="noopener noreferrer" class="github-footer-link">
              github.com/${esc(user.login || profile.username)} →
            </a>
          </div>
        `;

        const refreshBtn = container.querySelector('[data-github-refresh]');
        if (refreshBtn) {
          refreshBtn.addEventListener('click', () => loadProfile(true, true));
        }

        const toggleBtn = container.querySelector('[data-github-toggle-repos]');
        if (toggleBtn) {
          toggleBtn.addEventListener('click', () => {
            expandedRepos = !expandedRepos;
            if (lastPayload) renderProfileCard(lastPayload);
          });
        }

        observeRevealTargets(container);
      };

      const renderErrorState = (err) => {
        container.innerHTML = `
          <div class="github-error-state">
            <div>
              <p class="github-account-role">${esc(profile.label)} &middot; @${esc(profile.username)}</p>
              <p class="github-error-title">Live GitHub API preview unavailable</p>
              <p class="github-error-desc">${esc(err?.message || 'Unable to load GitHub data right now.')}</p>
            </div>
            <div class="github-card-actions">
              <button
                type="button"
                class="btn btn-secondary btn-sm github-refresh-btn"
                data-github-refresh="${esc(profile.username)}"
              >
                <span class="github-refresh-label">Refresh</span>
              </button>
              <a href="${esc(profile.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                View GitHub Profile
              </a>
            </div>
          </div>
        `;

        const retryBtn = container.querySelector('[data-github-refresh]');
        if (retryBtn) {
          retryBtn.addEventListener('click', () => loadProfile(true, true));
        }
      };

      const loadProfile = async (forceRefresh = false, showSkeletonIfEmpty = false) => {
        if (isLoading) return;
        isLoading = true;
        setRefreshButtonLoading(true);

        if (showSkeletonIfEmpty && !lastPayload) {
          renderSkeleton(container, profile.username);
        }

        try {
          const payload = await fetchGitHubProfileAndRepos(profile.username, forceRefresh);
          renderProfileCard(payload);
        } catch (err) {
          renderErrorState(err);
        } finally {
          isLoading = false;
          setRefreshButtonLoading(false);
        }
      };

      return { profile, loadProfile };
    })
    .filter(Boolean);

  // Initial load for both accounts independently in parallel
  let lastAutoRefreshAt = Date.now();
  await Promise.all(controllers.map((ctrl) => ctrl.loadProfile(false, true)));

  const triggerAutoRefresh = () => {
    lastAutoRefreshAt = Date.now();
    controllers.forEach((ctrl) => {
      void ctrl.loadProfile(true, false);
    });
  };

  // Automatic 5-minute refresh while the portfolio is open and visible
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      triggerAutoRefresh();
    }
  }, GITHUB_AUTO_REFRESH_MS);

  // Refresh immediately if returning to the tab after 5+ minutes away
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastAutoRefreshAt >= GITHUB_AUTO_REFRESH_MS) {
      triggerAutoRefresh();
    }
  });
}

/* --------------------------------------------------------------------------
   9. Contact Form & Copy Email
   -------------------------------------------------------------------------- */
function isValidEmailAddress(value) {
  const email = value.trim();
  if (!email || email.length > 160 || /\s/.test(email)) return false;

  const parts = email.split('@');
  if (parts.length !== 2) return false;

  const [local, domain] = parts;
  if (!local || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;

  if (!domain || domain.length < 3 || domain.length > 253) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..') || !domain.includes('.')) {
    return false;
  }

  const labels = domain.split('.');
  if (labels.some((label) => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-') || !/^[a-zA-Z0-9-]+$/.test(label))) {
    return false;
  }

  const tld = labels[labels.length - 1];
  return /^[a-zA-Z]{2,}$/.test(tld) || /^xn--[a-zA-Z0-9-]{2,}$/i.test(tld);
}

async function submitContactToFormspree(payload, timeoutMs = 15000) {
  try {
    const result = await apiClient.submitContact(payload, { timeoutMs });

    if (!result.isJson) {
      return {
        ok: false,
        kind: 'warning',
        includeMailto: true,
        message: 'Your message is ready to send! Choose Email or WhatsApp below to deliver it directly.',
      };
    }

    const data = result.data || {};
    if (data.unconfigured) {
      return {
        ok: false,
        kind: 'warning',
        includeMailto: true,
        message:
          data.message ||
          'Direct contact options are ready below. Choose Email or WhatsApp to send your pre-filled message right away.',
      };
    }

    if (result.ok && (data.ok === true || data.ok === undefined)) {
      return {
        ok: true,
        kind: 'success',
        includeMailto: false,
        message:
          data.message ||
          'Thank you! Your message has been sent successfully. Guruvu Galla Hari will get back to you soon.',
      };
    }

    const fieldErrors = Array.isArray(data.errors) ? data.errors : [];
    const errorDetail =
      data.error ||
      fieldErrors
        .map((item) => item?.message)
        .filter(Boolean)
        .join(', ');

    if (result.status === 429) {
      return {
        ok: false,
        kind: 'warning',
        includeMailto: true,
        message: errorDetail || 'Too many submissions right now. Please wait a moment or email directly below.',
      };
    }

    return {
      ok: false,
      kind: 'error',
      includeMailto: result.status >= 500,
      fieldErrors,
      message: errorDetail || 'Unable to send your message right now. Please review your details and try again.',
    };
  } catch (err) {
    if (err && typeof err === 'object' && (err.isTimeout || err.isAborted || err.name === 'AbortError')) {
      return {
        ok: false,
        kind: 'error',
        includeMailto: true,
        message: 'The request timed out while contacting the mail service. Please try again or email directly below.',
      };
    }
    return {
      ok: false,
      kind: 'error',
      includeMailto: true,
      message: 'Network error while sending your message. Please check your connection or email directly below.',
    };
  }
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  helper.style.pointerEvents = 'none';
  document.body.appendChild(helper);
  helper.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(helper);
  return ok;
}

function initCopyButtons() {
  document.querySelectorAll('[data-copy-value]').forEach((btn) => {
    if (btn.dataset.copyBound === 'true') return;
    btn.dataset.copyBound = 'true';
    const defaultLabel = btn.textContent?.trim() || 'Copy';
    const defaultTooltip = btn.getAttribute('data-tooltip') || '';
    let resetTimer = 0;

    btn.addEventListener('click', async () => {
      const val = btn.getAttribute('data-copy-value') || '';
      if (!val) return;
      const copied = await copyTextToClipboard(val);
      if (copied) {
        if (resetTimer) window.clearTimeout(resetTimer);
        btn.textContent = 'Copied!';
        if (defaultTooltip) btn.setAttribute('data-tooltip', 'Copied to clipboard');
        resetTimer = window.setTimeout(() => {
          btn.textContent = defaultLabel;
          if (defaultTooltip) btn.setAttribute('data-tooltip', defaultTooltip);
        }, 2000);
      }
    });
  });
}

function initContactForm() {
  initCopyButtons();

  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('form-status');
  const submitBtn = document.getElementById('contact-submit-btn');
  if (!form || !statusEl || !submitBtn) return;

  const nameInput = document.getElementById('contact-name');
  const emailInput = document.getElementById('contact-email');
  const subjectInput = document.getElementById('contact-subject');
  const messageInput = document.getElementById('contact-message');
  const charCountEl = document.getElementById('message-char-count');
  const defaultSubmitLabel = submitBtn.textContent?.trim() || 'Send Message';

  const fields = [
    {
      key: 'name',
      input: nameInput,
      errorEl: document.getElementById('error-name'),
      touched: false,
      validate(raw) {
        const val = raw.trim();
        if (!val) return 'Name is required.';
        if (val.length < 2) return 'Name must be at least 2 characters.';
        if (val.length > 100) return 'Name must be 100 characters or fewer.';
        return '';
      },
    },
    {
      key: 'email',
      input: emailInput,
      errorEl: document.getElementById('error-email'),
      touched: false,
      validate(raw) {
        const val = raw.trim();
        if (!val) return 'Email address is required.';
        if (val.length > 160) return 'Email address must be 160 characters or fewer.';
        if (!isValidEmailAddress(val)) {
          return 'Please enter a valid email address (e.g., name@example.com).';
        }
        return '';
      },
    },
    {
      key: 'subject',
      input: subjectInput,
      errorEl: document.getElementById('error-subject'),
      touched: false,
      validate(raw) {
        const val = raw.trim();
        if (!val) return 'Subject is required.';
        if (val.length < 3) return 'Subject must be at least 3 characters.';
        if (val.length > 150) return 'Subject must be 150 characters or fewer.';
        return '';
      },
    },
    {
      key: 'message',
      input: messageInput,
      errorEl: document.getElementById('error-message'),
      touched: false,
      validate(raw) {
        const val = raw.trim();
        if (!val) return 'Message is required.';
        if (val.length < 10) return 'Message must be at least 10 characters.';
        if (val.length > 3000) return 'Message must be 3000 characters or fewer.';
        return '';
      },
    },
  ].filter((f) => f.input);

  const updateCharCount = () => {
    if (!charCountEl || !messageInput) return;
    const len = messageInput.value.trim().length;
    charCountEl.textContent = `${len} / 3000`;
  };
  updateCharCount();

  const applyFieldState = (field, errorMsg) => {
    const { input, errorEl } = field;
    if (!input) return;

    if (errorMsg) {
      input.setAttribute('aria-invalid', 'true');
      input.removeAttribute('data-valid');
      if (errorEl) {
        errorEl.textContent = errorMsg;
        errorEl.hidden = false;
      }
    } else {
      input.removeAttribute('aria-invalid');
      if (field.touched && input.value.trim().length > 0) {
        input.setAttribute('data-valid', 'true');
      } else {
        input.removeAttribute('data-valid');
      }
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
    }
  };

  const validateField = (field) => {
    const errorMsg = field.validate(field.input?.value || '');
    applyFieldState(field, errorMsg);
    return errorMsg;
  };

  const resetAllFieldStates = () => {
    fields.forEach((field) => {
      field.touched = false;
      field.input?.removeAttribute('aria-invalid');
      field.input?.removeAttribute('data-valid');
      if (field.errorEl) {
        field.errorEl.textContent = '';
        field.errorEl.hidden = true;
      }
    });
    updateCharCount();
  };

  const setSubmitLoadingState = (loading) => {
    submitBtn.disabled = loading;
    fields.forEach((field) => {
      if (field.input) field.input.readOnly = loading;
    });

    if (loading) {
      form.setAttribute('aria-busy', 'true');
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.classList.add('is-loading');
      submitBtn.innerHTML = '';
      const spinner = document.createElement('span');
      spinner.className = 'btn-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = 'Sending message…';
      submitBtn.append(spinner, label);
    } else {
      form.removeAttribute('aria-busy');
      submitBtn.removeAttribute('aria-busy');
      submitBtn.classList.remove('is-loading');
      submitBtn.textContent = defaultSubmitLabel;
    }
  };

  let hasAttemptedSubmit = false;
  let isSubmitting = false;

  fields.forEach((field) => {
    field.input.addEventListener('blur', () => {
      field.touched = true;
      validateField(field);
    });

    field.input.addEventListener('input', () => {
      if (field.key === 'message') {
        updateCharCount();
      }
      if (field.touched || field.input.getAttribute('aria-invalid') === 'true') {
        validateField(field);
      }
      if (hasAttemptedSubmit && statusEl.classList.contains('error')) {
        const anyInvalid = fields.some((f) => Boolean(f.validate(f.input?.value || '')));
        if (!anyInvalid) {
          statusEl.style.display = 'none';
          statusEl.textContent = '';
        }
      }
    });
  });

  const showStatus = (kind, message, includeMailto = false) => {
    statusEl.className = `form-alert ${kind}`;
    statusEl.style.display = 'block';
    statusEl.innerHTML = '';

    const textNode = document.createElement('p');
    textNode.textContent = message;
    statusEl.appendChild(textNode);

    if (includeMailto) {
      const actionsRow = document.createElement('div');
      actionsRow.className = 'form-status-actions';

      const senderName = (nameInput?.value || '').trim();
      const senderEmail = (emailInput?.value || '').trim();
      const subjectVal = (subjectInput?.value || '').trim() || 'Portfolio Inquiry';
      const messageVal = (messageInput?.value || '').trim();

      const mailLink = document.createElement('a');
      const subj = encodeURIComponent(subjectVal);
      const body = encodeURIComponent(
        `Hi Guruvu Galla Hari,\n\n${messageVal}\n\nBest regards,\n${senderName}${senderEmail ? `\n${senderEmail}` : ''}`
      );
      mailLink.href = `mailto:${PORTFOLIO_CONFIG.email}?subject=${subj}&body=${body}`;
      mailLink.className = 'btn btn-secondary btn-sm';
      mailLink.textContent = `Send via Email (${PORTFOLIO_CONFIG.email})`;

      const waLink = document.createElement('a');
      const waParts = [];
      if (senderName) waParts.push(`Hi Hari, I'm ${senderName}.`);
      else waParts.push('Hi Hari,');
      if (subjectVal && subjectVal !== 'Portfolio Inquiry') waParts.push(`Subject: ${subjectVal}`);
      if (messageVal) waParts.push(messageVal);
      else waParts.push('I visited your portfolio and would like to connect with you.');
      waLink.href = `https://wa.me/917093980219?text=${encodeURIComponent(waParts.join('\n\n'))}`;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.className = 'btn btn-whatsapp btn-sm';
      waLink.textContent = 'Send via WhatsApp';

      actionsRow.append(mailLink, waLink);
      statusEl.appendChild(actionsRow);
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    hasAttemptedSubmit = true;
    const errors = [];

    fields.forEach((field) => {
      field.touched = true;
      const err = validateField(field);
      if (err) errors.push({ field, err });
    });

    if (errors.length > 0) {
      const summary =
        errors.length === 1
          ? errors[0].err
          : `Please fix the ${errors.length} highlighted fields before sending your message.`;
      showStatus('error', summary);
      errors[0].field.input?.focus();
      return;
    }

    const name = (nameInput?.value || '').trim();
    const email = (emailInput?.value || '').trim();
    const subject = (subjectInput?.value || '').trim();
    const message = (messageInput?.value || '').trim();

    isSubmitting = true;
    setSubmitLoadingState(true);
    statusEl.style.display = 'none';
    statusEl.textContent = '';

    try {
      const result = await submitContactToFormspree({ name, email, subject, message });

      if (result.ok) {
        form.reset();
        hasAttemptedSubmit = false;
        resetAllFieldStates();
        showStatus('success', result.message, false);
        statusEl.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'nearest',
        });
      } else {
        if (Array.isArray(result.fieldErrors)) {
          result.fieldErrors.forEach((item) => {
            const matched = fields.find((f) => f.key === item?.field);
            if (matched && item?.message) {
              applyFieldState(matched, item.message);
            }
          });
        }
        showStatus(result.kind || 'error', result.message, Boolean(result.includeMailto));
      }
    } finally {
      isSubmitting = false;
      setSubmitLoadingState(false);
    }
  });
}

function initDynamicCanonicalMetadata() {
  try {
    const { protocol, hostname, origin, pathname } = window.location;
    if (protocol !== 'https:' && protocol !== 'http:') return;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') return;
    const canonicalUrl = `${origin}${pathname}`;

    if (!document.querySelector('link[rel="canonical"]')) {
      const link = document.createElement('link');
      link.rel = 'canonical';
      link.href = canonicalUrl;
      document.head.appendChild(link);
    }
    if (!document.querySelector('meta[property="og:url"]')) {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:url');
      meta.content = canonicalUrl;
      document.head.appendChild(meta);
    }
  } catch {
    // Ignore restricted location access
  }
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  initDynamicCanonicalMetadata();
  initTheme();
  initNavigation();
  initTypingAnimation();
  initScrollReveal();
  initSkillFilter();
  initModals();
  initProjectsSync((scope) => observeRevealTargets(scope));
  initLearningJourney((scope) => observeRevealTargets(scope));
  initAssetsAndResume();
  initGitHub();
  initContactForm();
});

export {};
