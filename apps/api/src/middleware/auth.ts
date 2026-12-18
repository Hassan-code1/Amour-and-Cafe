import type { AdminRole } from '@cafe/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ADMIN_SESSION_COOKIE_NAME } from '../config/cookies.js';
import { HttpError } from '../lib/http-error.js';
import type { AuthService } from '../modules/auth/service.js';

export function createRequireAuth(authService: AuthService): RequestHandler {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    const rawToken = cookies?.[ADMIN_SESSION_COOKIE_NAME];
    req.auth = await authService.authenticateSession(rawToken);
    next();
  };
}

export function requireRole(...allowedRoles: AdminRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.auth.user.role)) {
      next(new HttpError(403, 'FORBIDDEN', 'Insufficient permissions'));
      return;
    }

    next();
  };
}
