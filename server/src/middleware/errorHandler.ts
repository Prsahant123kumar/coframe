import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { isProd } from '../config/env';
import { HttpError } from '../utils/httpError';

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, 'Route not found'));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const issues = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return res.status(400).json({ message: issues[0]?.message ?? 'Invalid request', issues });
  }
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooBig ? 413 : 400).json({ message: tooBig ? 'That image is over 10 MB' : 'Upload failed' });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message });
  }
  // Mongo duplicate key
  if (typeof err === 'object' && err && (err as { code?: number }).code === 11000) {
    return res.status(409).json({ message: 'That value is already in use' });
  }
  console.error(err);
  res.status(500).json({ message: isProd ? 'Something went wrong' : String((err as Error)?.message ?? err) });
}