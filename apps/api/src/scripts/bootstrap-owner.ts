import {
  AdminPasswordPolicySchema,
  NormalizedEmailSchema,
} from '@cafe/shared';
import type { PrismaClient } from '@prisma/client';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { loadDotEnvFiles, parseEnv, requireDatabaseUrl } from '../config/env.js';
import { createPrismaClient } from '../lib/db.js';
import { hashPassword } from '../lib/password.js';

export const BootstrapOwnerInputSchema = z.object({
  name: z.string().trim().min(2, 'BOOTSTRAP_OWNER_NAME must be at least 2 characters').max(100),
  email: NormalizedEmailSchema,
  password: AdminPasswordPolicySchema,
});

export type BootstrapOwnerInput = z.infer<typeof BootstrapOwnerInputSchema>;

export interface BootstrapStore {
  hasExistingOwner(): Promise<boolean>;
  findUserByEmail(email: string): Promise<{ id: string } | null>;
  createOwnerAndAudit(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<{ id: string; email: string }>;
}

class PrismaBootstrapStore implements BootstrapStore {
  constructor(private readonly prisma: PrismaClient) {}

  async hasExistingOwner(): Promise<boolean> {
    const existing = await this.prisma.adminUser.findFirst({
      where: { role: 'OWNER' },
      select: { id: true },
    });
    return existing !== null;
  }

  async findUserByEmail(email: string): Promise<{ id: string } | null> {
    return this.prisma.adminUser.findUnique({
      where: { email },
      select: { id: true },
    });
  }

  async createOwnerAndAudit(input: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<{ id: string; email: string }> {
    return this.prisma.$transaction(async (tx) => {
      const owner = await tx.adminUser.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash,
          role: 'OWNER',
          isActive: true,
        },
        select: { id: true, email: true },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: owner.id,
          action: 'ADMIN_OWNER_BOOTSTRAPPED',
          targetType: 'AdminUser',
          targetId: owner.id,
          metadata: { role: 'OWNER' },
        },
      });

      return owner;
    });
  }
}

export async function bootstrapOwner(
  store: BootstrapStore,
  rawEnv: Record<string, string | undefined>,
): Promise<{ id: string; email: string }> {
  const parsed = BootstrapOwnerInputSchema.safeParse({
    name: rawEnv.BOOTSTRAP_OWNER_NAME,
    email: rawEnv.BOOTSTRAP_OWNER_EMAIL,
    password: rawEnv.BOOTSTRAP_OWNER_PASSWORD,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(
      `Missing or invalid bootstrap owner configuration (${details}). Set BOOTSTRAP_OWNER_NAME, BOOTSTRAP_OWNER_EMAIL, and BOOTSTRAP_OWNER_PASSWORD (>= 12 chars).`,
    );
  }

  const ownerExists = await store.hasExistingOwner();
  if (ownerExists) {
    throw new Error(
      'An OWNER account already exists. Refusing to bootstrap another owner.',
    );
  }

  const emailTaken = await store.findUserByEmail(parsed.data.email);
  if (emailTaken) {
    throw new Error('An admin account with BOOTSTRAP_OWNER_EMAIL already exists.');
  }

  const passwordHash = await hashPassword(parsed.data.password);
  return store.createOwnerAndAudit({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash,
  });
}

async function main(): Promise<void> {
  loadDotEnvFiles();
  const env = parseEnv(process.env);
  requireDatabaseUrl(env);

  const prisma = createPrismaClient();
  try {
    const created = await bootstrapOwner(
      new PrismaBootstrapStore(prisma),
      process.env,
    );
    console.log(`Bootstrapped OWNER account (${created.id}) successfully.`);
  } finally {
    await prisma.$disconnect();
  }
}

const isEntryPoint = process.argv[1] === fileURLToPath(import.meta.url);
if (isEntryPoint) {
  main().catch((error: unknown) => {
    console.error(
      'Owner bootstrap failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    process.exit(1);
  });
}
