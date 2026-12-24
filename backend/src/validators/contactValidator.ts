import type { ContactRequestPayload } from '../../../shared/types/api.js';

export const MAX_CONTACT_BODY_BYTES = 64 * 1024;

export interface ContactValidationResult {
  ok: true;
  data: ContactRequestPayload;
}

export interface ContactValidationError {
  ok: false;
  status: number;
  error: string;
}

export function isValidEmail(raw: string): boolean {
  const email = raw.trim();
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
  if (
    labels.some(
      (label) =>
        !label ||
        label.length > 63 ||
        label.startsWith('-') ||
        label.endsWith('-') ||
        !/^[a-zA-Z0-9-]+$/.test(label)
    )
  ) {
    return false;
  }

  const tld = labels[labels.length - 1];
  return /^[a-zA-Z]{2,}$/.test(tld) || /^xn--[a-zA-Z0-9-]{2,}$/i.test(tld);
}

export function isValidFormspreeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'formspree.io' || parsed.hostname.endsWith('.formspree.io'))
    );
  } catch {
    return false;
  }
}

export function validateContactPayload(
  rawBody: unknown
): ContactValidationResult | ContactValidationError {
  let parsedBody: Partial<ContactRequestPayload> = {};
  if (typeof rawBody === 'string') {
    if (rawBody.length > MAX_CONTACT_BODY_BYTES) {
      return { ok: false, status: 413, error: 'Submission payload is too large.' };
    }
    try {
      const json = JSON.parse(rawBody) as unknown;
      if (json && typeof json === 'object' && !Array.isArray(json)) {
        parsedBody = json as Partial<ContactRequestPayload>;
      }
    } catch {
      return { ok: false, status: 400, error: 'Invalid JSON payload.' };
    }
  } else if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    parsedBody = rawBody as Partial<ContactRequestPayload>;
  }

  const name = typeof parsedBody.name === 'string' ? parsedBody.name.trim() : '';
  const email = typeof parsedBody.email === 'string' ? parsedBody.email.trim() : '';
  const subject = typeof parsedBody.subject === 'string' ? parsedBody.subject.trim() : '';
  const message = typeof parsedBody.message === 'string' ? parsedBody.message.trim() : '';

  if (name.length < 2 || name.length > 100) {
    return { ok: false, status: 400, error: 'Please enter your name (2–100 characters).' };
  }
  if (!isValidEmail(email) || email.length > 160) {
    return { ok: false, status: 400, error: 'Please enter a valid email address.' };
  }
  if (subject.length < 3 || subject.length > 150) {
    return { ok: false, status: 400, error: 'Please enter a subject (3–150 characters).' };
  }
  if (message.length < 10 || message.length > 3000) {
    return { ok: false, status: 400, error: 'Please enter a message (10–3000 characters).' };
  }

  return { ok: true, data: { name, email, subject, message } };
}
