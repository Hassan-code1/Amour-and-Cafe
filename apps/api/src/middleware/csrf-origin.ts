import type { NextFunction, Request, Response } from 'express';
import { ADMIN_SESSION_COOKIE_NAME, CSRF_COOKIE_NAME } from '../config/cookies.js';
import { getAllowedOrigins, type ApiEnv } from '../config/env.js';
import { HttpError } from '../lib/http-error.js';
import { timingSafeTokenEqual } from '../lib/tokens.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseOrigin(headerValue: string): string | null {
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

export function createCsrfOriginMiddleware(env: ApiEnv) {
  const allowedOrigins = new Set(getAllowedOrigins(env));

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const originHeader = req.get('origin');
    const refererHeader = req.get('referer');
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const hasSessionCookie = Boolean(cookies?.[ADMIN_SESSION_COOKIE_NAME]);

    if (originHeader) {
      const parsed = parseOrigin(originHeader);
      if (!parsed || !allowedOrigins.has(parsed)) {
        next(new HttpError(403, 'FORBIDDEN', 'Origin check failed'));
        return;
      }
    } else if (refererHeader) {
      const parsed = parseOrigin(refererHeader);
      if (!parsed || !allowedOrigins.has(parsed)) {
        next(new HttpError(403, 'FORBIDDEN', 'Referer origin check failed'));
        return;
      }
    } else if (hasSessionCookie) {
      next(
        new HttpError(
          403,
          'FORBIDDEN',
          'Missing Origin or Referer header for authenticated mutation',
        ),
      );
      return;
    }

    if (hasSessionCookie) {
      const csrfHeader = req.get('x-csrf-token');
      const csrfCookie = cookies?.[CSRF_COOKIE_NAME];
      const requireDoubleSubmit =
        env.COOKIE_SAME_SITE === 'none' || csrfHeader !== undefined;

      if (
        requireDoubleSubmit &&
        (!csrfHeader ||
          !csrfCookie ||
          !timingSafeTokenEqual(csrfHeader, csrfCookie))
      ) {
        next(new HttpError(403, 'FORBIDDEN', 'Invalid CSRF token'));
        return;
      }
    }

    next();
  };
}
