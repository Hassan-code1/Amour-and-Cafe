import type { AuditLogDto } from '@cafe/shared';
import { randomUUID } from 'node:crypto';
import type {
  AuditRepository,
  CreateAuditLogInput,
  ListAuditLogsQuery,
  ListAuditLogsResult,
} from '../../src/modules/audit/repository.js';
import type {
  AdminSessionRecord,
  AdminSessionWithUser,
  AdminUserRecord,
  AuthRepository,
  CreateAdminUserInput,
} from '../../src/modules/auth/repository.js';

export class InMemoryAuthRepository implements AuthRepository {
  public readonly users = new Map<string, AdminUserRecord>();
  public readonly sessions = new Map<string, AdminSessionRecord>();

  seedUser(user: AdminUserRecord): void {
    this.users.set(user.id, { ...user });
  }

  findUserByEmail(email: string): Promise<AdminUserRecord | null> {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return Promise.resolve({ ...user });
      }
    }
    return Promise.resolve(null);
  }

  findUserById(id: string): Promise<AdminUserRecord | null> {
    const user = this.users.get(id);
    return Promise.resolve(user ? { ...user } : null);
  }

  listUsers(): Promise<AdminUserRecord[]> {
    return Promise.resolve(
      Array.from(this.users.values()).map((user) => ({ ...user })),
    );
  }

  createUser(input: CreateAdminUserInput): Promise<AdminUserRecord> {
    const now = new Date();
    const record: AdminUserRecord = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      isActive: true,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(record.id, record);
    return Promise.resolve({ ...record });
  }

  createSessionAndTouchLogin(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<AdminSessionRecord> {
    const user = this.users.get(input.userId);
    if (!user) {
      throw new Error(`User not found: ${input.userId}`);
    }
    user.lastLoginAt = input.now;
    user.updatedAt = input.now;

    const session: AdminSessionRecord = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: input.now,
    };
    this.sessions.set(session.id, session);
    return Promise.resolve({ ...session });
  }

  findSessionByTokenHash(
    tokenHash: string,
  ): Promise<AdminSessionWithUser | null> {
    for (const session of this.sessions.values()) {
      if (session.tokenHash === tokenHash) {
        const user = this.users.get(session.userId);
        if (!user) {
          return Promise.resolve(null);
        }
        return Promise.resolve({
          ...session,
          user: { ...user },
        });
      }
    }
    return Promise.resolve(null);
  }

  revokeSessionById(sessionId: string, revokedAt: Date): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && session.revokedAt === null) {
      session.revokedAt = revokedAt;
    }
    return Promise.resolve();
  }

  updateUserActiveStatus(input: {
    userId: string;
    isActive: boolean;
    revokedAt: Date;
  }): Promise<AdminUserRecord | null> {
    const user = this.users.get(input.userId);
    if (!user) {
      return Promise.resolve(null);
    }

    user.isActive = input.isActive;
    user.updatedAt = input.revokedAt;

    if (!input.isActive) {
      for (const session of this.sessions.values()) {
        if (session.userId === input.userId && session.revokedAt === null) {
          session.revokedAt = input.revokedAt;
        }
      }
    }

    return Promise.resolve({ ...user });
  }
}

export class InMemoryAuditRepository implements AuditRepository {
  public readonly entries: AuditLogDto[] = [];

  create(input: CreateAuditLogInput): Promise<AuditLogDto> {
    const entry: AuditLogDto = {
      id: randomUUID(),
      actorUserId: input.actorUserId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadata: input.metadata,
      createdAt: new Date().toISOString(),
    };
    this.entries.unshift(entry);
    return Promise.resolve(entry);
  }

  list(query: ListAuditLogsQuery): Promise<ListAuditLogsResult> {
    const start = (query.page - 1) * query.pageSize;
    return Promise.resolve({
      items: this.entries.slice(start, start + query.pageSize),
      total: this.entries.length,
    });
  }
}
