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

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  let parsedBody: ContactPayload = {};
  if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body) as ContactPayload;
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid JSON payload.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    parsedBody = req.body as ContactPayload;
  }

  const name = typeof parsedBody.name === 'string' ? parsedBody.name.trim() : '';
  const email = typeof parsedBody.email === 'string' ? parsedBody.email.trim() : '';
  const subject = typeof parsedBody.subject === 'string' ? parsedBody.subject.trim() : '';
  const message = typeof parsedBody.message === 'string' ? parsedBody.message.trim() : '';

  if (name.length < 2 || name.length > 100) {
    res.status(400).json({ ok: false, error: 'Please enter your name (2–100 characters).' });
    return;
  }
  if (!isValidEmail(email) || email.length > 160) {
    res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
    return;
  }
  if (subject.length < 3 || subject.length > 150) {
    res.status(400).json({ ok: false, error: 'Please enter a subject (3–150 characters).' });
    return;
  }
  if (message.length < 10 || message.length > 3000) {
    res.status(400).json({ ok: false, error: 'Please enter a message (10–3000 characters).' });
    return;
  }

  const formspreeEndpoint = process.env.FORMSPREE_ENDPOINT?.trim() || '';
  const contactToEmail = process.env.CONTACT_TO_EMAIL?.trim() || '';

  if (!formspreeEndpoint || !isValidFormspreeUrl(formspreeEndpoint)) {
    res.status(200).json({
      ok: false,
      unconfigured: true,
      message:
        'Direct contact options are ready below. Choose Email or WhatsApp to send your pre-filled message right away.',
    });
    return;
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
      res.status(statusCode).json({
        ok: false,
        error: upstreamError,
        ...(Array.isArray(responseData.errors) ? { errors: responseData.errors } : {}),
      });
      return;
    }

    res.status(200).json({
      ok: true,
      message: 'Your message has been sent successfully via Formspree.',
    });
  } catch {
    res.status(502).json({
      ok: false,
      error: 'Unable to reach Formspree right now. Please use the direct email or WhatsApp options below.',
    });
  }
}
