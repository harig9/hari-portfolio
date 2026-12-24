import type { Request, Response } from 'express';
import { getAssetsStatus } from '../services/assetsService.js';

export function getAssetsStatusHandler(_req: Request, res: Response): void {
  res.status(200).json(getAssetsStatus());
}
