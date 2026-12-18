import type {
  AdminCreateUserRequest,
  AdminLoginRequest,
  AdminUserDto,
} from '@cafe/shared';
import type { ApiEnv } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import {
  generateCsrfToken,
  generateSessionToken,
  hashSessionToken,
} from '../../lib/tokens.js';
import type { AuditService } from '../audit/service.js';
import { toAdminUserDto, type AuthRepository } from './repository.js';

// Precomputed dummy Argon2id hash to equalize timing when email does not exist.
const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export interface LoginResult {
  user: AdminUserDto;
  rawSessionToken: string;
  csrfToken: string;
}

export class AuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly auditService: AuditService,
    private readonly env: ApiEnv,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async login(input: AdminLoginRequest): Promise<LoginResult> {
    const user = await this.authRepo.findUserByEmail(input.email);

    if (!user) {
      await verifyPassword(DUMMY_ARGON2_HASH, input.password);
      await this.auditService.record({
        actorUserId: null,
        action: 'ADMIN_LOGIN_FAILED',
        targetType: 'AdminUser',
        targetId: 'unknown',
        metadata: { reason: 'unknown_email' },
      });
      throw new HttpError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    const passwordMatches = await verifyPassword(user.passwordHash, input.password);
    if (!passwordMatches) {
      await this.auditService.record({
        actorUserId: user.id,
        action: 'ADMIN_LOGIN_FAILED',
        targetType: 'AdminUser',
        targetId: user.id,
        metadata: { reason: 'invalid_password' },
      });
      throw new HttpError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }

    if (!user.isActive) {
      await this.auditService.record({
        actorUserId: user.id,
        action: 'ADMIN_LOGIN_FAILED',
        targetType: 'AdminUser',
        targetId: user.id,
        metadata: { reason: 'inactive_account' },
      });
      throw new HttpError(403, 'FORBIDDEN', 'Account is inactive');
    }

    const currentTime = this.now();
    const rawSessionToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawSessionToken);
    const expiresAt = new Date(
      currentTime.getTime() + this.env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    );

    const session = await this.authRepo.createSessionAndTouchLogin({
      userId: user.id,
      tokenHash,
      expiresAt,
      now: currentTime,
    });

    await this.auditService.record({
      actorUserId: user.id,
      action: 'ADMIN_LOGIN_SUCCESS',
      targetType: 'AdminSession',
      targetId: session.id,
      metadata: { role: user.role },
    });

    return {
      user: toAdminUserDto({ ...user, lastLoginAt: currentTime }),
      rawSessionToken,
      csrfToken: generateCsrfToken(),
    };
  }

  async authenticateSession(
    rawToken: string | undefined,
  ): Promise<{ user: AdminUserDto; sessionId: string }> {
    if (!rawToken) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await this.authRepo.findSessionByTokenHash(tokenHash);
    const currentTime = this.now();

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= currentTime.getTime()
    ) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Session expired or invalid');
    }

    if (!session.user.isActive) {
      throw new HttpError(403, 'FORBIDDEN', 'Account is inactive');
    }

    return {
      user: toAdminUserDto(session.user),
      sessionId: session.id,
    };
  }

  async logout(sessionId: string, actorUserId: string): Promise<void> {
    await this.authRepo.revokeSessionById(sessionId, this.now());
    await this.auditService.record({
      actorUserId,
      action: 'ADMIN_LOGOUT',
      targetType: 'AdminSession',
      targetId: sessionId,
      metadata: {},
    });
  }

  async listUsers(): Promise<AdminUserDto[]> {
    const users = await this.authRepo.listUsers();
    return users.map(toAdminUserDto);
  }

  async createUser(
    actorUserId: string,
    input: AdminCreateUserRequest,
  ): Promise<AdminUserDto> {
    const existing = await this.authRepo.findUserByEmail(input.email);
    if (existing) {
      throw new HttpError(
        409,
        'CONFLICT',
        'An admin account with this email already exists',
      );
    }

    const passwordHash = await hashPassword(input.password);
    const created = await this.authRepo.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });

    await this.auditService.record({
      actorUserId,
      action: 'ADMIN_USER_CREATED',
      targetType: 'AdminUser',
      targetId: created.id,
      metadata: { role: created.role },
    });

    return toAdminUserDto(created);
  }

  async updateUserStatus(
    actorUserId: string,
    targetUserId: string,
    isActive: boolean,
  ): Promise<AdminUserDto> {
    if (actorUserId === targetUserId && !isActive) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Cannot deactivate your own account',
      );
    }

    const updated = await this.authRepo.updateUserActiveStatus({
      userId: targetUserId,
      isActive,
      revokedAt: this.now(),
    });

    if (!updated) {
      throw new HttpError(404, 'NOT_FOUND', 'Admin user not found');
    }

    await this.auditService.record({
      actorUserId,
      action: 'ADMIN_USER_STATUS_UPDATED',
      targetType: 'AdminUser',
      targetId: updated.id,
      metadata: { isActive: updated.isActive },
    });

    return toAdminUserDto(updated);
  }
}
