import type { StaffProfileDto, StaffRole } from '@cafe/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ApiEnv } from '../config/env.js';
import { HttpError } from '../lib/http-error.js';
import {
  getSupabaseAdminClient,
  verifySupabaseRequestAuth,
} from '../lib/supabase.js';

interface StaffProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'manager';
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export function mapStaffProfileRow(row: StaffProfileRow): StaffProfileDto {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export function createRequireStaffAuth(env: ApiEnv): RequestHandler {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const authResult = await verifySupabaseRequestAuth(req, env);
    if (!authResult.ok) {
      next(
        new HttpError(
          authResult.status === 403 ? 403 : 401,
          authResult.status === 403 ? 'FORBIDDEN' : 'UNAUTHORIZED',
          authResult.message || 'Authentication required',
        ),
      );
      return;
    }

    const adminClient = getSupabaseAdminClient(env);
    if (!adminClient) {
      next(
        new HttpError(
          500,
          'INTERNAL_ERROR',
          'Supabase server credentials are not configured.',
        ),
      );
      return;
    }

    const userId = authResult.auth.jwtClaims?.sub;
    if (!userId) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    const { data, error } = await adminClient
      .from('staff_profiles')
      .select('id, full_name, email, role, is_active, created_by, created_at')
      .eq('id', userId)
      .maybeSingle<StaffProfileRow>();

    if (error) {
      next(
        new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to verify staff profile.',
        ),
      );
      return;
    }

    if (!data) {
      next(
        new HttpError(
          403,
          'FORBIDDEN',
          'No staff profile is linked to this account.',
        ),
      );
      return;
    }

    if (!data.is_active) {
      next(
        new HttpError(
          403,
          'FORBIDDEN',
          'This staff account has been deactivated.',
        ),
      );
      return;
    }

    req.staffAuth = {
      profile: mapStaffProfileRow(data),
    };
    next();
  };
}

export function requireStaffRole(...allowedRoles: StaffRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.staffAuth) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.staffAuth.profile.role)) {
      next(
        new HttpError(
          403,
          'FORBIDDEN',
          'You do not have permission to access this resource.',
        ),
      );
      return;
    }

    next();
  };
}
