import type { ApiErrorResponse } from '@cafe/shared';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http-error.js';
import { logger } from '../lib/logger.js';

export function notFoundHandler(_req: Request, res: Response): void {
  const body: ApiErrorResponse = {
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  };
  res.status(404).json(body);
}

function isPayloadTooLargeError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const record = err as { type?: unknown; status?: unknown; statusCode?: unknown };
  return (
    record.type === 'entity.too.large' ||
    record.status === 413 ||
    record.statusCode === 413
  );
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    const body: ApiErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (isPayloadTooLargeError(err)) {
    const body: ApiErrorResponse = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request payload exceeds the maximum allowed size',
      },
    };
    res.status(413).json(body);
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    const body: ApiErrorResponse = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body',
      },
    };
    res.status(400).json(body);
    return;
  }

  logger.error('Unhandled request error', {
    method: req.method,
    path: req.path,
    errorName: err instanceof Error ? err.name : 'UnknownError',
    ...(process.env.NODE_ENV !== 'production' && err instanceof Error
      ? { errorMessage: err.message }
      : {}),
  });

  const isProd = process.env.NODE_ENV === 'production';
  const message =
    !isProd && err instanceof Error ? err.message : 'Internal server error';

  const body: ApiErrorResponse = {
    error: {
      code: 'INTERNAL_ERROR',
      message,
    },
  };
  res.status(500).json(body);
}
