import { ApiErrorResponseSchema } from '@cafe/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { getSessionCookieOptions } from '../src/config/cookies.js';
import { parseEnv } from '../src/config/env.js';
import { sanitizeAuditMetadata, sanitizeLogValue } from '../src/lib/logger.js';
import { hashPassword, verifyPassword } from '../src/lib/password.js';
import {
  bootstrapOwner,
  type BootstrapStore,
} from '../src/scripts/bootstrap-owner.js';
import {
  InMemoryAuditRepository,
  InMemoryAuthRepository,
} from './helpers/in-memory-stores.js';

describe('security controls, redaction, headers, and owner bootstrap', () => {
  it('hashes passwords using Argon2id and verifies accurately', async () => {
    const hash = await hashPassword('VeryStrongCafePass!2026');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'VeryStrongCafePass!2026')).toBe(true);
    expect(await verifyPassword(hash, 'wrong')).toBe(false);
  });

  it('redacts passwords, tokens, secrets, cookies, and phone numbers from logs/audit', () => {
    const redacted = sanitizeLogValue({
      password: 'secret-password',
      sessionToken: 'raw-token',
      cookie: 'cafe_admin_session=abc',
      customerPhone: '+919999999999',
      nested: {
        apiSecret: 'xyz',
        safeField: 'visible',
      },
    }) as Record<string, unknown>;

    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.sessionToken).toBe('[REDACTED]');
    expect(redacted.cookie).toBe('[REDACTED]');
    expect(redacted.customerPhone).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).apiSecret).toBe(
      '[REDACTED]',
    );
    expect((redacted.nested as Record<string, unknown>).safeField).toBe(
      'visible',
    );

    const audit = sanitizeAuditMetadata({
      role: 'OWNER',
      passwordHash: 'hash-value',
    });
    expect(audit).toEqual({ role: 'OWNER', passwordHash: '[REDACTED]' });
  });

  it('sets Secure cookie attribute in production mode', () => {
    const prodEnv = parseEnv({
      NODE_ENV: 'production',
      SESSION_SECRET: 'production-secret-key-with-at-least-32-characters',
      FRONTEND_ORIGIN: 'https://cafe.example.com',
    });

    const opts = getSessionCookieOptions(prodEnv);
    expect(opts.httpOnly).toBe(true);
    expect(opts.secure).toBe(true);
    expect(opts.sameSite).toBe('lax');
  });

  it('applies Helmet security headers, restrictive CORS, and 100kb JSON limit', async () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      FRONTEND_ORIGIN: 'http://localhost:5173',
    });
    const app = createApp(env, {
      authRepository: new InMemoryAuthRepository(),
      auditRepository: new InMemoryAuditRepository(),
    });

    const healthRes = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');

    expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
    expect(healthRes.headers['x-powered-by']).toBeUndefined();
    expect(healthRes.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(healthRes.headers['access-control-allow-credentials']).toBe('true');

    const disallowedCors = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example.com');
    expect(disallowedCors.headers['access-control-allow-origin']).toBeUndefined();
    expect(disallowedCors.headers['access-control-allow-credentials']).toBeUndefined();

    const defaultEnvApp = createApp(parseEnv({ NODE_ENV: 'test' }), {
      authRepository: new InMemoryAuthRepository(),
      auditRepository: new InMemoryAuditRepository(),
    });
    for (const allowedOrigin of [
      'http://localhost:5173',
      'https://amourandcafe.vercel.app',
      'https://cafe.hassansindhi.in',
      'https://www.cafe.hassansindhi.in',
    ]) {
      const allowedRes = await request(defaultEnvApp)
        .get('/api/v1/health')
        .set('Origin', allowedOrigin);
      expect(allowedRes.headers['access-control-allow-origin']).toBe(allowedOrigin);
      expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');
    }
    const defaultDisallowed = await request(defaultEnvApp)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example.com');
    expect(defaultDisallowed.headers['access-control-allow-origin']).toBeUndefined();

    // Oversized JSON payload (> 100kb) rejected with 413 JSON envelope
    const oversizedRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({
        email: 'owner@example.test',
        password: 'x'.repeat(120 * 1024),
      });
    expect(oversizedRes.status).toBe(413);
    expect(ApiErrorResponseSchema.safeParse(oversizedRes.body).success).toBe(true);
  });

  it('enforces safe owner bootstrap without hardcoded passwords', async () => {
    let ownerCount = 0;
    const store: BootstrapStore = {
      hasExistingOwner: () => Promise.resolve(ownerCount > 0),
      findUserByEmail: () => Promise.resolve(null),
      createOwnerAndAudit: ({ email, passwordHash }) => {
        expect(passwordHash.startsWith('$argon2id$')).toBe(true);
        ownerCount += 1;
        return Promise.resolve({ id: 'owner-1', email });
      },
    };

    // Rejects missing env inputs
    await expect(bootstrapOwner(store, {})).rejects.toThrow(
      /Missing or invalid bootstrap owner configuration/,
    );

    // Rejects weak/short password
    await expect(
      bootstrapOwner(store, {
        BOOTSTRAP_OWNER_NAME: 'Cafe Owner',
        BOOTSTRAP_OWNER_EMAIL: 'owner@cafe.example',
        BOOTSTRAP_OWNER_PASSWORD: 'short',
      }),
    ).rejects.toThrow(/at least 12 characters/);

    // Succeeds once
    const created = await bootstrapOwner(store, {
      BOOTSTRAP_OWNER_NAME: 'Cafe Owner',
      BOOTSTRAP_OWNER_EMAIL: 'Owner@Cafe.Example',
      BOOTSTRAP_OWNER_PASSWORD: 'UniqueBootstrapOwner!2026',
    });
    expect(created.email).toBe('owner@cafe.example');

    // Refuses creating a second OWNER
    await expect(
      bootstrapOwner(store, {
        BOOTSTRAP_OWNER_NAME: 'Second Owner',
        BOOTSTRAP_OWNER_EMAIL: 'owner2@cafe.example',
        BOOTSTRAP_OWNER_PASSWORD: 'UniqueBootstrapOwner!2026',
      }),
    ).rejects.toThrow(/already exists/);
  });
});
