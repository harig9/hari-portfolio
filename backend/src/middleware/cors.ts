import type { NextFunction, Request, Response } from 'express';
import { getAllowedCorsOrigins } from '../config/env.js';

export function createCorsMiddleware(allowedOriginsOverride?: readonly string[]) {
  const allowedSet = new Set(allowedOriginsOverride ?? getAllowedCorsOrigins());

  return function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
    const origin = req.get('origin');
    if (origin && allowedSet.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Cache-Control');
      res.setHeader('Access-Control-Max-Age', '600');
    }

    if (req.method === 'OPTIONS') {
      if (origin && !allowedSet.has(origin)) {
        res.status(403).json({ ok: false, error: 'Origin is not permitted by CORS policy.' });
        return;
      }
      res.status(204).end();
      return;
    }

    next();
  };
}
