import type { Request, Response } from 'express';
import type { HealthResponse } from '../../../shared/types/api.js';
import { APP_VERSION, getRuntimeConfig, SERVICE_NAME } from '../config/env.js';

export function getHealth(_req: Request, res: Response): void {
  const { nodeEnv } = getRuntimeConfig();
  const payload: HealthResponse = {
    ok: true,
    status: 'healthy',
    service: SERVICE_NAME,
    version: APP_VERSION,
    environment: nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  };
  res.status(200).json(payload);
}
