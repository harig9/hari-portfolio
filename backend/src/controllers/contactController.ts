import type { Request, Response } from 'express';
import { processContactSubmission } from '../services/contactService.js';

export async function postContact(req: Request, res: Response): Promise<void> {
  const result = await processContactSubmission(req.body);
  res.status(result.status).json(result.payload);
}
