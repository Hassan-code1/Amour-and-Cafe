import {
  AdminCreateUserRequestSchema,
  AdminLoginRequestSchema,
  AdminUpdateUserStatusRequestSchema,
  type AdminAuthResponseDto,
  type AdminCreateUserRequest,
  type AdminLoginRequest,
  type AdminUpdateUserStatusRequest,
  type AdminUserDto,
  type AdminUsersListResponseDto,
  type ApiSuccessResponse,
} from '@cafe/shared';
import { Router, type RequestHandler } from 'express';
import {
  ADMIN_SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  getClearCsrfCookieOptions,
  getClearSessionCookieOptions,
  getCsrfCookieOptions,
  getSessionCookieOptions,
} from '../../config/cookies.js';
import type { ApiEnv } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';
import { requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate-request.js';
import type { AuthService } from './service.js';

export function createAdminAuthRouter(options: {
  authService: AuthService;
  env: ApiEnv;
  requireAuth: RequestHandler;
  loginRateLimiter: RequestHandler;
}): Router {
  const { authService, env, requireAuth, loginRateLimiter } = options;
  const router = Router();

  router.post(
    '/login',
    loginRateLimiter,
    validateBody(AdminLoginRequestSchema),
    async (req, res) => {
      const body = req.body as AdminLoginRequest;
      const result = await authService.login(body);

      res.cookie(
        ADMIN_SESSION_COOKIE_NAME,
        result.rawSessionToken,
        getSessionCookieOptions(env),
      );
      res.cookie(CSRF_COOKIE_NAME, result.csrfToken, getCsrfCookieOptions(env));

      const response: AdminAuthResponseDto = {
        data: { user: result.user },
      };
      res.status(200).json(response);
    },
  );

  router.post('/logout', requireAuth, async (req, res) => {
    if (!req.auth) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    await authService.logout(req.auth.sessionId, req.auth.user.id);
    res.clearCookie(ADMIN_SESSION_COOKIE_NAME, getClearSessionCookieOptions(env));
    res.clearCookie(CSRF_COOKIE_NAME, getClearCsrfCookieOptions(env));

    const response: ApiSuccessResponse<{ loggedOut: true }> = {
      data: { loggedOut: true },
    };
    res.status(200).json(response);
  });

  router.get('/me', requireAuth, (req, res) => {
    if (!req.auth) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const response: AdminAuthResponseDto = {
      data: { user: req.auth.user },
    };
    res.status(200).json(response);
  });

  return router;
}

export function createAdminUsersRouter(options: {
  authService: AuthService;
  requireAuth: RequestHandler;
}): Router {
  const { authService, requireAuth } = options;
  const router = Router();

  router.use(requireAuth, requireRole('OWNER'));

  router.get('/', async (_req, res) => {
    const users = await authService.listUsers();
    const response: AdminUsersListResponseDto = {
      data: users,
    };
    res.status(200).json(response);
  });

  router.post(
    '/',
    validateBody(AdminCreateUserRequestSchema),
    async (req, res) => {
      if (!req.auth) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
      }

      const body = req.body as AdminCreateUserRequest;
      const created = await authService.createUser(req.auth.user.id, body);
      const response: ApiSuccessResponse<AdminUserDto> = {
        data: created,
      };
      res.status(201).json(response);
    },
  );

  router.patch(
    '/:id/status',
    validateBody(AdminUpdateUserStatusRequestSchema),
    async (req, res) => {
      if (!req.auth) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
      }

      const userId = req.params.id;
      if (!userId) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'User ID is required');
      }

      const body = req.body as AdminUpdateUserStatusRequest;
      const updated = await authService.updateUserStatus(
        req.auth.user.id,
        userId,
        body.isActive,
      );
      const response: ApiSuccessResponse<AdminUserDto> = {
        data: updated,
      };
      res.status(200).json(response);
    },
  );

  return router;
}
