interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

interface ContactPayload {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

function isValidEmail(raw: string): boolean {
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

function isValidFormspreeUrl(url: string): boolean {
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

export interface ContactSubmissionResult {
  status: number;
  payload: Record<string, unknown>;
}

const MAX_STRING_BODY_BYTES = 64 * 1024;

export async function processContactSubmission(rawBody: unknown): Promise<ContactSubmissionResult> {
  let parsedBody: ContactPayload = {};
  if (typeof rawBody === 'string') {
    if (rawBody.length > MAX_STRING_BODY_BYTES) {
      return {
        status: 413,
        payload: { ok: false, error: 'Submission payload is too large.' },
      };
    }
    try {
      parsedBody = JSON.parse(rawBody) as ContactPayload;
    } catch {
      return {
        status: 400,
        payload: { ok: false, error: 'Invalid JSON payload.' },
      };
    }
  } else if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    parsedBody = rawBody as ContactPayload;
  }

  const name = typeof parsedBody.name === 'string' ? parsedBody.name.trim() : '';
  const email = typeof parsedBody.email === 'string' ? parsedBody.email.trim() : '';
  const subject = typeof parsedBody.subject === 'string' ? parsedBody.subject.trim() : '';
  const message = typeof parsedBody.message === 'string' ? parsedBody.message.trim() : '';

  if (name.length < 2 || name.length > 100) {
    return {
      status: 400,
      payload: { ok: false, error: 'Please enter your name (2–100 characters).' },
    };
  }
  if (!isValidEmail(email) || email.length > 160) {
    return {
      status: 400,
      payload: { ok: false, error: 'Please enter a valid email address.' },
    };
  }
  if (subject.length < 3 || subject.length > 150) {
    return {
      status: 400,
      payload: { ok: false, error: 'Please enter a subject (3–150 characters).' },
    };
  }
  if (message.length < 10 || message.length > 3000) {
    return {
      status: 400,
      payload: { ok: false, error: 'Please enter a message (10–3000 characters).' },
    };
  }

  const formspreeEndpoint = process.env.FORMSPREE_ENDPOINT?.trim() || '';
  const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';

  if (!formspreeEndpoint || !isValidFormspreeUrl(formspreeEndpoint)) {
    return {
      status: 200,
      payload: {
        ok: false,
        unconfigured: true,
        message:
          'Direct contact options are ready below. Choose Email or WhatsApp to send your pre-filled message right away.',
      },
    };
  }

  try {
    const upstream = await fetch(formspreeEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
      body: JSON.stringify({
        name,
        email,
        _replyto: email,
        _subject: `[Portfolio] ${subject}`,
        subject,
        message,
        ...(contactToEmail ? { recipient: contactToEmail } : {}),
      }),
    });

    const responseData = (await upstream.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      errors?: Array<{ field?: string; message?: string }>;
    };

    if (!upstream.ok) {
      const upstreamError =
        responseData.error ||
        responseData.errors?.map((e) => e.message).filter(Boolean).join(', ') ||
        'Formspree could not accept this submission right now.';
      const statusCode =
        upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502;
      return {
        status: statusCode,
        payload: {
          ok: false,
          error: upstreamError,
          ...(Array.isArray(responseData.errors) ? { errors: responseData.errors } : {}),
        },
      };
    }

    return {
      status: 200,
      payload: {
        ok: true,
        message: 'Your message has been sent successfully via Formspree.',
      },
    };
  } catch {
    return {
      status: 502,
      payload: {
        ok: false,
        error: 'Unable to reach Formspree right now. Please use the direct email or WhatsApp options below.',
      },
    };
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  const result = await processContactSubmission(req.body);
  res.status(result.status).json(result.payload);
}
