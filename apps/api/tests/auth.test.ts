import { AdminAuthResponseSchema } from '@cafe/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  ADMIN_SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
} from '../src/config/cookies.js';
import { parseEnv } from '../src/config/env.js';
import { hashPassword } from '../src/lib/password.js';
import {
  InMemoryAuditRepository,
  InMemoryAuthRepository,
} from './helpers/in-memory-stores.js';

const FRONTEND_ORIGIN = 'http://localhost:5173';
const OWNER_ID = '00000000-0000-4000-8000-000000000101';
const STAFF_ID = '00000000-0000-4000-8000-000000000102';
const INACTIVE_ID = '00000000-0000-4000-8000-000000000103';

function getSetCookieHeaders(headers: Record<string, unknown>): string[] {
  const setCookies = headers['set-cookie'];
  if (Array.isArray(setCookies)) {
    return setCookies.filter((item): item is string => typeof item === 'string');
  }
  return typeof setCookies === 'string' ? [setCookies] : [];
}

function extractCookieValue(
  headers: Record<string, unknown>,
  cookieName: string,
): string | undefined {
  for (const header of getSetCookieHeaders(headers)) {
    const [pair] = header.split(';');
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const name = pair.slice(0, eqIndex).trim();
    const value = pair.slice(eqIndex + 1).trim();
    if (name === cookieName) {
      return value;
    }
  }
  return undefined;
}

describe('Admin authentication, sessions, RBAC, CSRF, and rate limiting', () => {
  let authRepo: InMemoryAuthRepository;
  let auditRepo: InMemoryAuditRepository;
  let currentTime: Date;

  async function setupApp(envOverrides: Record<string, string> = {}) {
    authRepo = new InMemoryAuthRepository();
    auditRepo = new InMemoryAuditRepository();
    currentTime = new Date('2026-12-14T10:00:00.000Z');

    const [ownerHash, staffHash, inactiveHash] = await Promise.all([
      hashPassword('OwnerPass!2026'),
      hashPassword('StaffPass!2026'),
      hashPassword('InactivePass!2026'),
    ]);

    authRepo.seedUser({
      id: OWNER_ID,
      name: 'Owner Admin',
      email: 'owner@example.test',
      passwordHash: ownerHash,
      role: 'OWNER',
      isActive: true,
      lastLoginAt: null,
      createdAt: currentTime,
      updatedAt: currentTime,
    });

    authRepo.seedUser({
      id: STAFF_ID,
      name: 'Staff Admin',
      email: 'staff@example.test',
      passwordHash: staffHash,
      role: 'STAFF',
      isActive: true,
      lastLoginAt: null,
      createdAt: currentTime,
      updatedAt: currentTime,
    });

    authRepo.seedUser({
      id: INACTIVE_ID,
      name: 'Inactive Staff',
      email: 'inactive@example.test',
      passwordHash: inactiveHash,
      role: 'STAFF',
      isActive: false,
      lastLoginAt: null,
      createdAt: currentTime,
      updatedAt: currentTime,
    });

    const env = parseEnv({
      NODE_ENV: 'test',
      FRONTEND_ORIGIN,
      LOGIN_RATE_LIMIT_MAX: '5',
      ...envOverrides,
    });

    const app = createApp(env, {
      authRepository: authRepo,
      auditRepository: auditRepo,
      now: () => currentTime,
    });

    return { app, env };
  }

  beforeEach(async () => {
    await setupApp();
  });

  it('logs in successfully, sets HttpOnly/SameSite session cookie, and fetches /me', async () => {
    const { app } = await setupApp();

    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'OWNER@example.test', password: 'OwnerPass!2026' });

    expect(loginRes.status).toBe(200);
    const parsed = AdminAuthResponseSchema.parse(loginRes.body);
    expect(parsed.data.user.email).toBe('owner@example.test');
    expect(parsed.data.user.role).toBe('OWNER');
    expect('passwordHash' in (loginRes.body as { data: { user: object } }).data.user).toBe(false);

    const rawCookies = getSetCookieHeaders(loginRes.headers);
    const sessionHeader = rawCookies.find((c) =>
      c.startsWith(`${ADMIN_SESSION_COOKIE_NAME}=`),
    );
    expect(sessionHeader).toBeDefined();
    expect(sessionHeader).toContain('HttpOnly');
    expect(sessionHeader).toContain('SameSite=Lax');

    const sessionToken = extractCookieValue(
      loginRes.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );
    expect(sessionToken).toBeDefined();

    // Stored token in DB must be hashed, not equal to raw cookie value
    const storedSessions = Array.from(authRepo.sessions.values());
    expect(storedSessions).toHaveLength(1);
    expect(storedSessions[0]?.tokenHash).not.toBe(sessionToken);
    expect(storedSessions[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const meRes = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(sessionToken)}`);

    expect(meRes.status).toBe(200);
    expect(AdminAuthResponseSchema.parse(meRes.body).data.user.id).toBe(OWNER_ID);
    expect(auditRepo.entries.some((e) => e.action === 'ADMIN_LOGIN_SUCCESS')).toBe(
      true,
    );
  });

  it('rejects invalid password with 401 and audits without logging password', async () => {
    const { app } = await setupApp();

    const res = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'WrongPassword!123' });

    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
    const failedAudit = auditRepo.entries.find(
      (e) => e.action === 'ADMIN_LOGIN_FAILED',
    );
    expect(failedAudit).toBeDefined();
    expect(JSON.stringify(failedAudit)).not.toContain('WrongPassword');

    const unknownEmailRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'nobody@example.test', password: 'WrongPassword!123' });
    expect(unknownEmailRes.status).toBe(401);
    expect(unknownEmailRes.headers['set-cookie']).toBeUndefined();
    expect(
      auditRepo.entries.some(
        (e) =>
          e.action === 'ADMIN_LOGIN_FAILED' &&
          e.metadata.reason === 'unknown_email',
      ),
    ).toBe(true);
  });

  it('rejects inactive account with 403 even when password is valid', async () => {
    const { app } = await setupApp();

    const res = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'inactive@example.test', password: 'InactivePass!2026' });

    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('rejects unauthenticated requests to protected admin endpoints with 401', async () => {
    const { app } = await setupApp();

    expect((await request(app).get('/api/v1/admin/auth/me')).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/admin/auth/logout')
          .set('Origin', FRONTEND_ORIGIN)
      ).status,
    ).toBe(401);
    expect((await request(app).get('/api/v1/admin/users')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/audit-logs')).status).toBe(
      401,
    );
  });

  it('allows STAFF on /me but blocks STAFF from OWNER-only routes with 403', async () => {
    const { app } = await setupApp();

    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'staff@example.test', password: 'StaffPass!2026' });

    expect(loginRes.status).toBe(200);
    const cookie = extractCookieValue(
      loginRes.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );

    const meRes = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`);
    expect(meRes.status).toBe(200);

    const listUsersRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`);
    expect(listUsersRes.status).toBe(403);

    const createUserRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`)
      .send({
        name: 'New User',
        email: 'new@example.test',
        password: 'NewUserPass!2026',
        role: 'STAFF',
      });
    expect(createUserRes.status).toBe(403);

    const updateStatusRes = await request(app)
      .patch(`/api/v1/admin/users/${OWNER_ID}/status`)
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`)
      .send({ isActive: false });
    expect(updateStatusRes.status).toBe(403);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`);
    expect(auditRes.status).toBe(403);
  });

  it('allows OWNER to list users, view audit logs, and prevents self-deactivation', async () => {
    const { app } = await setupApp();

    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });
    const ownerCookie = extractCookieValue(
      loginRes.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );

    const usersRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(ownerCookie)}`);
    expect(usersRes.status).toBe(200);
    expect(
      (usersRes.body as { data: Array<{ passwordHash?: string }> }).data.every(
        (u) => !('passwordHash' in u),
      ),
    ).toBe(true);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs?page=1&pageSize=10')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(ownerCookie)}`);
    expect(auditRes.status).toBe(200);

    const selfDeactivate = await request(app)
      .patch(`/api/v1/admin/users/${OWNER_ID}/status`)
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(ownerCookie)}`)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(400);
  });

  it('rejects expired sessions and sessions revoked via deactivation', async () => {
    const { app } = await setupApp({ SESSION_TTL_HOURS: '2' });

    const staffLogin = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'staff@example.test', password: 'StaffPass!2026' });
    const staffCookie = extractCookieValue(
      staffLogin.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );

    const ownerLogin = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });
    const ownerCookie = extractCookieValue(
      ownerLogin.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );

    // Deactivate staff -> revokes active staff sessions immediately
    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${STAFF_ID}/status`)
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(ownerCookie)}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const revokedStaffMe = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(staffCookie)}`);
    expect(revokedStaffMe.status).toBe(401);

    // Advance time past 2 hours -> owner session expires
    currentTime = new Date(currentTime.getTime() + 3 * 60 * 60 * 1000);
    const expiredOwnerMe = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(ownerCookie)}`);
    expect(expiredOwnerMe.status).toBe(401);
  });

  it('invalidates session on logout so reused cookie is rejected with 401', async () => {
    const { app } = await setupApp();

    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });

    const cookie = extractCookieValue(
      loginRes.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );

    const logoutRes = await request(app)
      .post('/api/v1/admin/auth/logout')
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`);

    expect(logoutRes.status).toBe(200);
    expect(auditRepo.entries.some((e) => e.action === 'ADMIN_LOGOUT')).toBe(true);

    // Reusing old token must be rejected
    const afterLogoutMe = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(cookie)}`);
    expect(afterLogoutMe.status).toBe(401);
  });

  it('enforces strict login rate limiting (429 RATE_LIMITED)', async () => {
    const { app } = await setupApp({ LOGIN_RATE_LIMIT_MAX: '3' });

    for (let i = 0; i < 3; i += 1) {
      const attempt = await request(app)
        .post('/api/v1/admin/auth/login')
        .set('Origin', FRONTEND_ORIGIN)
        .send({ email: 'owner@example.test', password: 'WrongPassword!123' });
      expect(attempt.status).toBe(401);
    }

    const blocked = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });

    expect(blocked.status).toBe(429);
    expect((blocked.body as { error: { code: string } }).error.code).toBe(
      'RATE_LIMITED',
    );
  });

  it('enforces CSRF / Origin / Referer and split-origin CSRF token protection', async () => {
    const { app } = await setupApp();

    // Cross-origin login attempt blocked
    const badLoginOrigin = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', 'https://evil.example.com')
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });
    expect(badLoginOrigin.status).toBe(403);

    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });
    const sessionCookie = extractCookieValue(
      loginRes.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );

    // Missing Origin/Referer on authenticated mutation -> 403
    const missingOriginRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(sessionCookie)}`)
      .send({
        name: 'Created Staff',
        email: 'created1@example.test',
        password: 'CreatedStaff!2026',
        role: 'STAFF',
      });
    expect(missingOriginRes.status).toBe(403);

    // Cross-origin logout attempt -> 403
    const evilLogoutRes = await request(app)
      .post('/api/v1/admin/auth/logout')
      .set('Origin', 'https://attacker.example.com')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(sessionCookie)}`);
    expect(evilLogoutRes.status).toBe(403);

    // Mismatched Origin -> 403
    const evilOriginRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Origin', 'https://attacker.example.com')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(sessionCookie)}`)
      .send({
        name: 'Created Staff',
        email: 'created1@example.test',
        password: 'CreatedStaff!2026',
        role: 'STAFF',
      });
    expect(evilOriginRes.status).toBe(403);

    // Mismatched Referer -> 403
    const evilRefererRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Referer', 'https://attacker.example.com/form')
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(sessionCookie)}`)
      .send({
        name: 'Created Staff',
        email: 'created1@example.test',
        password: 'CreatedStaff!2026',
        role: 'STAFF',
      });
    expect(evilRefererRes.status).toBe(403);

    // Valid Referer (without Origin) succeeds in same-origin lax mode
    const validRefererRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Referer', `${FRONTEND_ORIGIN}/admin/users`)
      .set('Cookie', `${ADMIN_SESSION_COOKIE_NAME}=${String(sessionCookie)}`)
      .send({
        name: 'Created Staff',
        email: 'created1@example.test',
        password: 'CreatedStaff!2026',
        role: 'STAFF',
      });
    expect(validRefererRes.status).toBe(201);

    // Split-origin mode (COOKIE_SAME_SITE=none) enforces Secure cookies + X-CSRF-Token
    const { app: splitApp } = await setupApp({ COOKIE_SAME_SITE: 'none' });
    const splitLogin = await request(splitApp)
      .post('/api/v1/admin/auth/login')
      .set('Origin', FRONTEND_ORIGIN)
      .send({ email: 'owner@example.test', password: 'OwnerPass!2026' });
    const rawSplitList = getSetCookieHeaders(splitLogin.headers);
    const splitSessionHeader = rawSplitList.find((c) =>
      c.startsWith(`${ADMIN_SESSION_COOKIE_NAME}=`),
    );
    expect(splitSessionHeader).toContain('SameSite=None');
    expect(splitSessionHeader).toContain('Secure');

    const splitSession = extractCookieValue(
      splitLogin.headers,
      ADMIN_SESSION_COOKIE_NAME,
    );
    const splitCsrf = extractCookieValue(splitLogin.headers, CSRF_COOKIE_NAME);
    const cookieHeader = `${ADMIN_SESSION_COOKIE_NAME}=${String(splitSession)}; ${CSRF_COOKIE_NAME}=${String(splitCsrf)}`;

    // Without X-CSRF-Token in split-origin mode -> 403
    const missingCsrf = await request(splitApp)
      .post('/api/v1/admin/users')
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', cookieHeader)
      .send({
        name: 'Split Staff',
        email: 'split@example.test',
        password: 'SplitStaff!2026',
        role: 'STAFF',
      });
    expect(missingCsrf.status).toBe(403);

    // Wrong X-CSRF-Token in split-origin mode -> 403
    const wrongCsrf = await request(splitApp)
      .post('/api/v1/admin/users')
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', 'wrong-csrf-token-value')
      .send({
        name: 'Split Staff',
        email: 'split@example.test',
        password: 'SplitStaff!2026',
        role: 'STAFF',
      });
    expect(wrongCsrf.status).toBe(403);

    // With matching X-CSRF-Token -> 201
    const validCsrf = await request(splitApp)
      .post('/api/v1/admin/users')
      .set('Origin', FRONTEND_ORIGIN)
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', String(splitCsrf))
      .send({
        name: 'Split Staff',
        email: 'split@example.test',
        password: 'SplitStaff!2026',
        role: 'STAFF',
      });
    expect(validCsrf.status).toBe(201);
  });
});
