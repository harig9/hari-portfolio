import type { ContactResponsePayload } from '../../../shared/types/api.js';
import { getRuntimeConfig } from '../config/env.js';
import {
  isValidFormspreeUrl,
  validateContactPayload,
} from '../validators/contactValidator.js';

export interface ServiceResult<T> {
  status: number;
  payload: T;
}

export async function processContactSubmission(
  rawBody: unknown
): Promise<ServiceResult<ContactResponsePayload>> {
  const validation = validateContactPayload(rawBody);
  if (!validation.ok) {
    return {
      status: validation.status,
      payload: { ok: false, error: validation.error },
    };
  }

  const { name, email, subject, message } = validation.data;
  const { formspreeEndpoint, contactToEmail, requestTimeoutMs } = getRuntimeConfig();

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
      signal: AbortSignal.timeout(requestTimeoutMs),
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
        error:
          'Unable to reach Formspree right now. Please use the direct email or WhatsApp options below.',
      },
    };
  }
}
