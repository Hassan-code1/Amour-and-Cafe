import type { AdminRole, AdminUserDto } from '@cafe/shared';
import type { PrismaClient } from '@prisma/client';

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface AdminSessionWithUser extends AdminSessionRecord {
  user: AdminUserRecord;
}

export interface CreateAdminUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<AdminUserRecord | null>;
  findUserById(id: string): Promise<AdminUserRecord | null>;
  listUsers(): Promise<AdminUserRecord[]>;
  createUser(input: CreateAdminUserInput): Promise<AdminUserRecord>;
  createSessionAndTouchLogin(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<AdminSessionRecord>;
  findSessionByTokenHash(tokenHash: string): Promise<AdminSessionWithUser | null>;
  revokeSessionById(sessionId: string, revokedAt: Date): Promise<void>;
  updateUserActiveStatus(input: {
    userId: string;
    isActive: boolean;
    revokedAt: Date;
  }): Promise<AdminUserRecord | null>;
}

export function toAdminUserDto(user: AdminUserRecord): AdminUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserByEmail(email: string): Promise<AdminUserRecord | null> {
    return this.prisma.adminUser.findUnique({ where: { email } });
  }

  async findUserById(id: string): Promise<AdminUserRecord | null> {
    return this.prisma.adminUser.findUnique({ where: { id } });
  }

  async listUsers(): Promise<AdminUserRecord[]> {
    return this.prisma.adminUser.findMany({
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createUser(input: CreateAdminUserInput): Promise<AdminUserRecord> {
    return this.prisma.adminUser.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: input.role,
        isActive: true,
      },
    });
  }

  async createSessionAndTouchLogin(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<AdminSessionRecord> {
    return this.prisma.$transaction(async (tx) => {
      await tx.adminUser.update({
        where: { id: input.userId },
        data: { lastLoginAt: input.now },
      });

      return tx.adminSession.create({
        data: {
          userId: input.userId,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        },
      });
    });
  }

  async findSessionByTokenHash(
    tokenHash: string,
  ): Promise<AdminSessionWithUser | null> {
    return this.prisma.adminSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  }

  async revokeSessionById(sessionId: string, revokedAt: Date): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async updateUserActiveStatus(input: {
    userId: string;
    isActive: boolean;
    revokedAt: Date;
  }): Promise<AdminUserRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.adminUser.findUnique({
        where: { id: input.userId },
      });
      if (!existing) {
        return null;
      }

      const updated = await tx.adminUser.update({
        where: { id: input.userId },
        data: { isActive: input.isActive },
      });

      if (!input.isActive) {
        await tx.adminSession.updateMany({
          where: { userId: input.userId, revokedAt: null },
          data: { revokedAt: input.revokedAt },
        });
      }

      return updated;
    });
  }
}
