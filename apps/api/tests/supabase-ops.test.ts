import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadDotEnvFiles, parseEnv } from '../src/config/env.js';
import { getSupabaseAdminClient, isSupabaseServerConfigured } from '../src/lib/supabase.js';
import { SupabaseMenuRepository } from '../src/modules/supabase-ops/repositories.js';

loadDotEnvFiles();

const hasSupabaseEnv =
  Boolean(process.env.SUPABASE_URL) &&
  Boolean(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEYS);

describe('Amour Café Supabase RBAC, Analytics & Dynamic Menu API', () => {
  it('rejects unauthenticated requests to all staff/admin/ops endpoints with 401', async () => {
    const app = createApp(parseEnv({ NODE_ENV: 'test' }));

    const protectedPaths = [
      { method: 'get' as const, path: '/api/v1/admin/staff/me' },
      { method: 'get' as const, path: '/api/v1/admin/analytics?timeframe=30d' },
      { method: 'get' as const, path: '/api/v1/admin/managers' },
      { method: 'post' as const, path: '/api/v1/admin/managers' },
      { method: 'get' as const, path: '/api/v1/admin/ops/orders' },
      { method: 'get' as const, path: '/api/v1/admin/ops/reservations' },
      { method: 'get' as const, path: '/api/v1/admin/ops/menu' },
      { method: 'post' as const, path: '/api/v1/admin/ops/menu' },
    ];

    for (const entry of protectedPaths) {
      const res =
        entry.method === 'get'
          ? await request(app).get(entry.path)
          : await request(app)
              .post(entry.path)
              .set('Origin', 'http://localhost:5173')
              .send({});
      expect(res.status).toBe(401);
    }
  });

  it.skipIf(!hasSupabaseEnv)(
    'loads all 16 seeded menu_items from live Supabase with Kota pricing (₹130–₹295)',
    async () => {
      const env = parseEnv(process.env);
      expect(isSupabaseServerConfigured(env)).toBe(true);
      const adminClient = getSupabaseAdminClient(env);
      expect(adminClient).not.toBeNull();
      if (!adminClient) return;

      const repo = new SupabaseMenuRepository(adminClient);
      const catalog = await repo.getPublicCatalog();

      expect(catalog.isProvisional).toBe(false);
      expect(catalog.categories.map((c) => c.name)).toEqual([
        'Signature Coffee',
        'Artisanal Teas',
        'All-Day Savoury',
        'Patisserie & Desserts',
        'Student Combos',
      ]);
      expect(catalog.items.length).toBeGreaterThanOrEqual(16);

      const cappuccino = catalog.items.find((i) => i.slug === 'cappuccino');
      expect(cappuccino).toBeDefined();
      expect(cappuccino?.basePricePaise).toBe(17000);
      expect(cappuccino?.imageUrl).toContain('/src/images/');

      const lectureCombo = catalog.items.find(
        (i) => i.slug === 'the-morning-lecture-combo',
      );
      expect(lectureCombo).toBeDefined();
      expect(lectureCombo?.categoryName).toBe('Student Combos');
      expect(lectureCombo?.basePricePaise).toBe(26000);
    },
  );
});
