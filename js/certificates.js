/**
 * Centralized certificate registry and verified binary download utility.
 * Single source of truth for all published portfolio certificates (7 public)
 * and private drafts pending completion confirmation (1 draft, excluded from public UI & assets).
 * Original file contents, signatures, logos, QR codes, and text are preserved untouched.
 */

export const CERTIFICATE_FILTERS = [
  'All Certificates',
  'Artificial Intelligence',
  'Programming',
  'Full Stack Development',
  'Internship',
  'Achievements',
  'Workshops & Seminars',
  'Participation',
];

export const CERTIFICATES = [
  {
    id: 'reliance-python-programming',
    number: '03',
    title: 'Python Programming',
    organization: 'Reliance Foundation Skilling Academy / Skill India Digital',
    dateValue: '30 July 2026',
    duration: '90 Hours',
    sortDate: '2026-07-30',
    type: 'Course Completion',
    categories: ['Programming'],
    codeValue: null,
    verifyUrl: null,
    previewMode: 'pdf',
    imagePath: null,
    thumbnailPath: '/assets/certificates/thumbnails/python-programming-reliance-foundation.webp',
    filePath: '/assets/certificates/python-programming-reliance-foundation.pdf',
    fileName: 'python-programming-reliance-foundation.pdf',
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 1,
    recipientNote: 'Guruvu Gandla Hari (as printed on certificate)',
  },
  {
    id: 'edu-tantr-fswd',
    number: '01',
    title: 'Full Stack Web Development Internship',
    organization: 'EDU TANTR',
    dateValue: 'July 2025 – October 2025',
    duration: '4 Months',
    sortDate: '2025-10-31',
    type: 'Internship Completion',
    categories: ['Full Stack Development', 'Internship'],
    codeValue: null,
    verifyUrl: null,
    previewMode: 'pdf',
    imagePath: null,
    thumbnailPath: '/assets/certificates/thumbnails/full-stack-certificate.webp',
    filePath: '/assets/full-stack-certificate.pdf',
    fileName: 'full-stack-certificate.pdf',
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 2,
    recipientNote: 'Guruvu Galla Hari',
  },
  {
    id: 'simplilearn-java-oops',
    number: '02',
    title: 'OOPs in Java',
    organization: 'Simplilearn SkillUp',
    dateValue: '26 May 2025',
    duration: null,
    sortDate: '2025-05-26',
    type: 'Course Completion',
    categories: ['Programming'],
    codeValue: '8391445',
    verifyUrl: null,
    previewMode: 'image',
    imagePath: '/assets/java-certificate.png',
    thumbnailPath: '/assets/java-certificate.png',
    filePath: '/assets/java-certificate.pdf',
    fileName: 'java-certificate.pdf',
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 1,
    recipientNote: 'Guruvu Galla Hari',
  },
  {
    id: 'outskill-ai-orchestrator',
    number: '04',
    title: 'AI Orchestrator Workshop',
    organization: 'Outskill',
    dateValue: null,
    duration: null,
    sortDate: null,
    type: 'Workshop Completion',
    categories: ['Artificial Intelligence', 'Workshops & Seminars'],
    codeValue: null,
    verifyUrl: null,
    previewMode: 'pdf',
    imagePath: null,
    thumbnailPath: '/assets/certificates/thumbnails/ai-orchestrator-workshop-outskill.webp',
    filePath: '/assets/certificates/ai-orchestrator-workshop-outskill.pdf',
    fileName: 'ai-orchestrator-workshop-outskill.pdf',
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 1,
    recipientNote: 'GURUVUGALLA HARI',
  },
  {
    id: 'lfv-application-screening',
    number: '05',
    title: 'Application Screening',
    organization: 'Light For Volunteer',
    dateValue: null,
    duration: null,
    sortDate: null,
    type: 'Certificate of Participation',
    categories: ['Participation'],
    codeValue: null,
    verifyUrl: null,
    previewMode: 'image',
    imagePath: '/assets/certificates/application-screening-light-for-volunteer.webp',
    thumbnailPath: '/assets/certificates/application-screening-light-for-volunteer.webp',
    filePath: '/assets/certificates/application-screening-light-for-volunteer.webp',
    fileName: 'application-screening-light-for-volunteer.webp',
    fileKind: 'webp',
    mimeType: 'image/webp',
    expectedPages: null,
    recipientNote: 'Guruvugalla Hari (participation — not employment or internship)',
  },
  {
    id: 'iitg-product-matters-6',
    number: '06',
    title: 'Product Matters 6.0',
    organization: 'E-Cell, IIT Guwahati',
    dateValue: null,
    duration: null,
    sortDate: null,
    type: 'Certificate of Merit',
    categories: ['Achievements'],
    codeValue: '2c1f016e-c208-4456-948b-75d712ab7cf0',
    verifyUrl: 'https://verification.givemycertificate.com/v/2c1f016e-c208-4456-948b-75d712ab7cf0',
    previewMode: 'pdf',
    imagePath: null,
    thumbnailPath: '/assets/certificates/thumbnails/product-matters-6-ecell-iit-guwahati.webp',
    filePath: '/assets/certificates/product-matters-6-ecell-iit-guwahati.pdf',
    fileName: 'product-matters-6-ecell-iit-guwahati.pdf',
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 1,
    recipientNote: 'Hari',
  },
  {
    id: 'brainic-career-guidance',
    number: '07',
    title: 'Career Guidance Webinar',
    organization: 'Brainic Academy',
    dateValue: null,
    duration: null,
    sortDate: null,
    type: 'Certificate of Participation',
    categories: ['Workshops & Seminars', 'Participation'],
    codeValue: null,
    verifyUrl: null,
    previewMode: 'pdf',
    imagePath: null,
    thumbnailPath: '/assets/certificates/thumbnails/career-guidance-webinar-brainic-academy.webp',
    filePath: '/assets/certificates/career-guidance-webinar-brainic-academy.pdf',
    fileName: 'career-guidance-webinar-brainic-academy.pdf',
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 1,
    recipientNote: 'Guruvu Galla Hari',
  },
];

export const PUBLIC_CERTIFICATE_COUNT = CERTIFICATES.length;
export const CERTIFICATES_MAP = Object.fromEntries(CERTIFICATES.map((cert) => [cert.id, cert]));

/**
 * Private draft entries held pending actual completion confirmation.
 * Intentionally excluded from CERTIFICATES, CERTIFICATES_MAP, UI rendering,
 * and public deployment assets (/public and /dist).
 */
export const PRIVATE_DRAFT_CERTIFICATES = [
  {
    id: 'cognevance-prompt-genai-completion-draft',
    title: 'Prompt Engineering & Generative AI',
    organization: 'Cognevance Technologies',
    type: 'Certificate of Completion',
    codeValue: 'CGN-VERIFIED-C7OCS9-40',
    startDate: '07 December 2026',
    endDate: '07 March 2027',
    dateValue: '07 December 2026 – 07 March 2027',
    sortDate: '2027-03-07',
    categories: ['Artificial Intelligence', 'Generative AI'],
    status: 'private-draft',
    published: false,
    pendingCompletionConfirmation: true,
    recipientNote: 'Guruvugalla Hari',
    signatory: 'Rohit Verma (Founder & CEO, Cognevance Technologies)',
    originalFileName: 'Full stack in CT 2k26-2k27(1).pdf',
    publicAssetPath: null,
    filePath: null,
    fileKind: 'pdf',
    mimeType: 'application/pdf',
    expectedPages: 1,
    enabledFeaturesOnPublish: [
      'Original PDF preview',
      'Fullscreen viewer',
      'Zoom functionality',
      'Download Certificate',
      'Copy Certificate ID',
    ],
  },
];

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function bytesMatch(bytes, expected, offset = 0) {
  if (!bytes || bytes.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (bytes[offset + i] !== expected[i]) return false;
  }
  return true;
}

export function validateBinarySignature(bytes, expectedKind) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) {
    return false;
  }
  if (expectedKind === 'pdf') {
    return bytesMatch(bytes, PDF_SIGNATURE, 0);
  }
  if (expectedKind === 'png') {
    return bytesMatch(bytes, PNG_SIGNATURE, 0);
  }
  if (expectedKind === 'webp') {
    const riff = [0x52, 0x49, 0x46, 0x46]; // RIFF
    const webp = [0x57, 0x45, 0x42, 0x50]; // WEBP
    return bytesMatch(bytes, riff, 0) && bytesMatch(bytes, webp, 8);
  }
  return false;
}

export function isLikelyHtmlResponse(contentType, bytes) {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml+xml')) {
    return true;
  }
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
    return false;
  }
  const sampleLen = Math.min(bytes.length, 64);
  let sample = '';
  for (let i = 0; i < sampleLen; i += 1) {
    sample += String.fromCharCode(bytes[i]);
  }
  const normalized = sample.trimStart().toLowerCase();
  return (
    normalized.startsWith('<!doctype html') ||
    normalized.startsWith('<html') ||
    normalized.startsWith('<head') ||
    normalized.startsWith('<!doctype')
  );
}

function isMimeCompatible(contentType, expectedKind) {
  const ct = String(contentType || '').toLowerCase().split(';')[0].trim();
  if (!ct) return true; // Allow empty MIME if binary magic signature matches strictly
  if (ct.startsWith('text/')) return false;
  if (expectedKind === 'pdf') {
    return ct === 'application/pdf' || ct === 'application/octet-stream';
  }
  if (expectedKind === 'webp') {
    return ct === 'image/webp' || ct === 'application/octet-stream';
  }
  if (expectedKind === 'png') {
    return ct === 'image/png' || ct === 'application/octet-stream';
  }
  return false;
}

/**
 * Validate a raw Response against HTML fallback and binary magic-byte signatures.
 * Returns a correctly typed Blob when valid; throws an informative Error otherwise.
 */
export async function validateCertificateResponse(response, cert) {
  if (!response || !response.ok) {
    const status = response ? response.status : 'unknown';
    throw new Error(`Certificate file request failed with HTTP ${status} (${cert.fileName}).`);
  }

  const contentType = response.headers?.get?.('content-type') || '';
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes.length === 0) {
    throw new Error(`Downloaded file was empty (${cert.fileName}).`);
  }

  if (isLikelyHtmlResponse(contentType, bytes)) {
    throw new Error(
      `Invalid download blocked: server returned HTML instead of ${cert.fileKind.toUpperCase()} for ${cert.fileName}.`
    );
  }

  if (!isMimeCompatible(contentType, cert.fileKind)) {
    throw new Error(
      `Invalid download blocked: unexpected MIME type "${contentType}" for ${cert.fileName}.`
    );
  }

  if (!validateBinarySignature(bytes, cert.fileKind)) {
    throw new Error(
      `Invalid download blocked: file signature did not match expected ${cert.fileKind.toUpperCase()} format (${cert.fileName}).`
    );
  }

  return new Blob([bytes], { type: cert.mimeType });
}

const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const RETRY_DELAYS_MS = [500, 1200];

function waitMs(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function isRetryableNetworkError(err) {
  if (!err) return false;
  const name = String(err.name || '');
  return name === 'TypeError' || name === 'AbortError' || name === 'TimeoutError';
}

/**
 * Fetches and strictly validates the original certificate binary with limited retries
 * for transient proxy/network failures (such as HTTP 502/503/504).
 * Uses standard proxy-friendly static GET requests on the first attempt rather than
 * aggressive cache-busting headers.
 */
export async function fetchValidatedCertificateBlob(cert, options = {}) {
  if (!cert || !cert.filePath || !cert.fileName) {
    throw new Error('Invalid certificate metadata.');
  }

  const fetchImpl = options.fetchImpl || window.fetch.bind(window);
  const targetUrl = encodeURI(options.overrideUrl || cert.filePath);
  const maxRetries =
    typeof options.maxRetries === 'number' && options.maxRetries >= 0
      ? options.maxRetries
      : RETRY_DELAYS_MS.length;

  let lastError = null;
  let attempts = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    attempts = attempt + 1;
    let response = null;

    try {
      response = await fetchImpl(targetUrl, {
        method: 'GET',
        credentials: 'same-origin',
        cache: attempt === 0 ? 'default' : 'reload',
      });
    } catch (networkErr) {
      lastError = new Error(
        `Network error while loading ${cert.fileName}. Please check your connection or use Open Original File.`
      );
      if (attempt < maxRetries && isRetryableNetworkError(networkErr)) {
        await waitMs(RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]);
        continue;
      }
      throw lastError;
    }

    if (!response.ok) {
      const status = response.status;
      if (attempt < maxRetries && RETRYABLE_HTTP_STATUSES.has(status)) {
        lastError = new Error(
          `Server temporarily returned HTTP ${status} for ${cert.fileName}.`
        );
        await waitMs(RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]);
        continue;
      }
      if (RETRYABLE_HTTP_STATUSES.has(status)) {
        const retrySuffix = attempt > 0 ? ` after ${attempts} attempts` : '';
        throw new Error(
          `Certificate file request failed with HTTP ${status} (${cert.fileName})${retrySuffix}. Please try again shortly or click Open Original File.`
        );
      }
      throw new Error(`Certificate file request failed with HTTP ${status} (${cert.fileName}).`);
    }

    // Validate HTML fallback blocking, MIME compatibility, and binary magic signature (no retry on invalid content)
    const blob = await validateCertificateResponse(response, cert);
    return { blob, attempts };
  }

  throw lastError || new Error(`Unable to fetch ${cert.fileName}.`);
}

/**
 * Safely fetches, validates, and downloads the original certificate binary.
 * Prevents saving SPA HTML fallbacks or corrupted error pages as PDFs/images.
 */
export async function safeDownloadCertificate(cert, options = {}) {
  const { blob, attempts } = await fetchValidatedCertificateBlob(cert, options);

  if (options.dryRun) {
    return {
      ok: true,
      bytes: blob.size,
      mimeType: blob.type,
      fileName: cert.fileName,
      attempts,
    };
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = cert.fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 15000);
  }

  return {
    ok: true,
    bytes: blob.size,
    mimeType: blob.type,
    fileName: cert.fileName,
    attempts,
  };
}
