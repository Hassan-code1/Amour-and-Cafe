import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const emptyStringToUndefined = (value: unknown): unknown => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

const optionalNonEmptyString = z.preprocess(
  emptyStringToUndefined,
  z.string().min(1).optional(),
);

const optionalPostgresUrl = z.preprocess(
  emptyStringToUndefined,
  z
    .string()
    .refine(
      (val) => val.startsWith('postgres://') || val.startsWith('postgresql://'),
      { error: 'Must be a postgresql:// or postgres:// connection URL' },
    )
    .optional(),
);

export const DEFAULT_FRONTEND_ORIGINS = [
  'http://localhost:5173',
  'https://amourandcafe.vercel.app',
  'https://cafe.hassansindhi.in',
  'https://www.cafe.hassansindhi.in',
] as const;

export const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    FRONTEND_ORIGIN: z
      .string()
      .default(DEFAULT_FRONTEND_ORIGINS.join(','))
      .refine(
        (val) =>
          val
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean)
            .every((entry) => z.url().safeParse(entry).success),
        { error: 'FRONTEND_ORIGIN must contain valid URL(s)' },
      ),
    COOKIE_SAME_SITE: z.enum(['lax', 'none']).default('lax'),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(5),
    LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    ORDER_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(20),
    ORDER_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    RESERVATION_AVAILABILITY_RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .min(1)
      .max(2000)
      .default(120),
    RESERVATION_AVAILABILITY_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    RESERVATION_RATE_LIMIT_MAX: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(15),
    RESERVATION_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    TRACKING_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(2000).default(60),
    TRACKING_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .default(15 * 60 * 1000),
    DEV_CLOCK_ISO: z.preprocess(
      emptyStringToUndefined,
      z.iso.datetime().optional(),
    ),
    SESSION_SECRET: z.preprocess(
      emptyStringToUndefined,
      z
        .string()
        .min(32, 'SESSION_SECRET must be at least 32 characters')
        .optional(),
    ),
    DATABASE_URL: optionalPostgresUrl,
    DIRECT_URL: optionalPostgresUrl,
    SUPABASE_URL: z.preprocess(emptyStringToUndefined, z.url().optional()),
    SUPABASE_PUBLISHABLE_KEY: optionalNonEmptyString,
    SUPABASE_PUBLISHABLE_KEYS: optionalNonEmptyString,
    SUPABASE_SECRET_KEY: optionalNonEmptyString,
    SUPABASE_SECRET_KEYS: optionalNonEmptyString,
    SUPABASE_JWKS_URL: z.preprocess(emptyStringToUndefined, z.url().optional()),
    SUPABASE_JWKS: optionalNonEmptyString,
    SUPABASE_DB_URL: optionalPostgresUrl,
    SUPABASE_STORAGE_BUCKET: optionalNonEmptyString,
    PUBLIC_SITE_URL: z.preprocess(emptyStringToUndefined, z.url().optional()),
    SERVE_WEB_DIST: z.preprocess(
      emptyStringToUndefined,
      z.enum(['true', 'false']).optional(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.SESSION_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_SECRET'],
        message: 'SESSION_SECRET is required in production',
      });
    }
  });

export type ApiEnv = z.infer<typeof EnvSchema>;

export function loadDotEnvFiles(): void {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const envCandidates = [
    resolve(process.cwd(), '.env'),
    resolve(currentDir, '../../.env'),
    resolve(currentDir, '../../../../.env'),
  ];

  for (const candidate of envCandidates) {
    if (existsSync(candidate)) {
      dotenv.config({ path: candidate });
    }
  }
}

export function parseEnv(rawEnv: Record<string, string | undefined>): ApiEnv {
  const result = EnvSchema.safeParse(rawEnv);

  if (!result.success) {
    const fieldList = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${fieldList}`);
  }

  return result.data;
}

let cachedEnv: ApiEnv | undefined;

export function getEnv(): ApiEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function getAllowedOrigins(env: ApiEnv): string[] {
  return env.FRONTEND_ORIGIN.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => new URL(entry).origin);
}

export function requireDatabaseUrl(env: ApiEnv = getEnv()): string {
  if (!env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL is required for database operations. Configure .env with your development Supabase/PostgreSQL URL.',
    );
  }
  return env.DATABASE_URL;
}
