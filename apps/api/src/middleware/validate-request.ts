import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { HttpError } from '../lib/http-error.js';

export function validateBody<T>(schema: z.ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      next(
        new HttpError(400, 'VALIDATION_ERROR', 'Invalid request payload', {
          issues,
        }),
      );
      return;
    }

    req.body = result.data;
    next();
  };
}
