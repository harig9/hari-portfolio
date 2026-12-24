import type { NextFunction, Request, Response } from 'express';

interface HttpError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

export function apiNotFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: 'API endpoint not found.',
    code: 'NOT_FOUND',
  });
}

export function centralizedErrorHandler(
  err: HttpError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      ok: false,
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      ok: false,
      error: 'Request payload is too large.',
      code: 'PAYLOAD_TOO_LARGE',
    });
    return;
  }

  const rawStatus = Number(err?.status ?? err?.statusCode);
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
  const isServerError = status >= 500;

  if (isServerError && process.env.NODE_ENV !== 'test') {
    console.error('[api-error]', err?.message || 'Unexpected server error');
  }

  res.status(status).json({
    ok: false,
    error: isServerError
      ? 'An unexpected server error occurred. Please try again shortly.'
      : err?.message || 'Request could not be completed.',
    code: isServerError ? 'INTERNAL_ERROR' : 'REQUEST_ERROR',
  });
}
