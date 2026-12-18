import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadDotEnvFiles, parseEnv } from '../src/config/env.js';
import {
  getSupabaseAdminClient,
  getSupabaseAnonClient,
  isSupabaseServerConfigured,
  resolveSupabaseServerEnv,
  verifySupabaseRequestAuth,
  type SupabaseStatusSummary,
} from '../src/lib/supabase.js';

loadDotEnvFiles();

const hasSupabaseEnv =
  Boolean(process.env.SUPABASE_URL) &&
  Boolean(process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEYS) &&
  Boolean(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEYS);

describe('@supabase/server integration', () => {
  it('validates Supabase env fields and handles unconfigured state safely', async () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      SUPABASE_URL: 'https://example-ref.supabase.co',
      SUPABASE_JWKS_URL: 'https://example-ref.supabase.co/auth/v1/.well-known/jwks.json',
    });

    expect(env.SUPABASE_URL).toBe('https://example-ref.supabase.co');
    expect(isSupabaseServerConfigured(parseEnv({ NODE_ENV: 'test' }))).toBe(false);

    const app = createApp(parseEnv({ NODE_ENV: 'test' }));
    const res = await request(app).get('/api/v1/health/supabase');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      data: {
        configured: false,
        reachable: false,
      },
    });
  });

  it('rejects missing bearer tokens via @supabase/server verifyAuth', async () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      SUPABASE_URL: 'https://example-ref.supabase.co',
      SUPABASE_JWKS_URL: 'https://example-ref.supabase.co/auth/v1/.well-known/jwks.json',
    });

    const fakeReq = {
      method: 'GET',
      protocol: 'https',
      originalUrl: '/api/v1/admin/auth/me',
      get: () => undefined,
    } as unknown as Parameters<typeof verifySupabaseRequestAuth>[0];

    const result = await verifySupabaseRequestAuth(fakeReq, env);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(401);
    }
  });

  it.skipIf(!hasSupabaseEnv)(
    'connects to configured Supabase project via @supabase/server and reports reachable status',
    async () => {
      const env = parseEnv(process.env);
      const resolved = resolveSupabaseServerEnv(env);
      expect(resolved.error).toBeNull();
      expect(isSupabaseServerConfigured(env)).toBe(true);
      expect(getSupabaseAdminClient(env)).not.toBeNull();
      expect(getSupabaseAnonClient(env)).not.toBeNull();

      const app = createApp(env);
      const res = await request(app).get('/api/v1/health/supabase');
      expect(res.status).toBe(200);
      const body = res.body as { data: SupabaseStatusSummary };
      expect(body.data.configured).toBe(true);
      expect(body.data.hasPublishableKey).toBe(true);
      expect(body.data.hasSecretKey).toBe(true);
      expect(body.data.hasJwksUrl).toBe(true);
      expect(body.data.reachable).toBe(true);
    },
  );
});
