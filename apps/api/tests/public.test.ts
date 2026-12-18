import {
  PROVISIONAL_PUBLIC_SETTINGS,
  PublicSettingsResponseSchema,
  type PublicCafeSettingsDto,
} from '@cafe/shared';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import type { PublicRepository } from '../src/modules/public/repository.js';

class StubPublicRepository implements PublicRepository {
  constructor(private readonly settings: PublicCafeSettingsDto) {}

  getPublicSettings(): Promise<PublicCafeSettingsDto> {
    return Promise.resolve(this.settings);
  }
}

describe('public settings, SEO endpoints, and SSR metadata injection', () => {
  const tempDirs: string[] = [];

  afterAll(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns provisional settings when no database is configured', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const response = await request(app).get('/api/v1/public/settings');
    expect(response.status).toBe(200);
    const parsed = PublicSettingsResponseSchema.safeParse(response.body);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.data.isProvisional).toBe(false);
      expect(parsed.data.data.cafeName).toBe('Amour and Cafe');
      expect(parsed.data.data.phone).toBe('+91 6375019785');
      expect(parsed.data.data.address).toContain('IIIT Kota Campus');
      expect(parsed.data.data.businessHours).toHaveLength(7);
    }
  });

  it('serves /robots.txt and /sitemap.xml using configured public origin', async () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      PUBLIC_SITE_URL: 'https://solacecoffee.example',
    });
    const app = createApp(env);

    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.headers['content-type']).toContain('text/plain');
    expect(robots.text).toContain('Disallow: /admin/');
    expect(robots.text).toContain('Sitemap: https://solacecoffee.example/sitemap.xml');

    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers['content-type']).toContain('application/xml');
    expect(sitemap.text).toContain('https://solacecoffee.example/');
    expect(sitemap.text).toContain('https://solacecoffee.example/hours');
    expect(sitemap.text).toContain('https://solacecoffee.example/location');
    expect(sitemap.text).toContain('https://solacecoffee.example/policies');
  });

  it('injects live route metadata, canonicals, and verified JSON-LD into built web dist HTML', async () => {
    const distDir = mkdtempSync(join(tmpdir(), 'cafe-web-dist-'));
    tempDirs.push(distDir);
    mkdirSync(join(distDir, 'about'), { recursive: true });

    const template = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Shell</title>
    <!--app-head-->
  </head>
  <body>
    <div id="root"><main>Prerendered content</main></div>
  </body>
</html>`;
    writeFileSync(join(distDir, 'index.html'), template);
    writeFileSync(join(distDir, 'about', 'index.html'), template);

    const confirmedSettings: PublicCafeSettingsDto = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      cafeName: 'Malabar Roasters',
      tagline: 'Single-estate coffee and wood-fired viennoiserie',
      storyCopy: 'Small-batch roasting in Kochi.',
      address: '14 Bastion Street, Fort Kochi 682001',
      phone: '+914842215555',
      email: 'hello@malabarroasters.example',
      mapUrl: 'https://maps.example.com/?q=Fort+Kochi',
      isProvisional: false,
    };

    const env = parseEnv({
      NODE_ENV: 'test',
      PUBLIC_SITE_URL: 'https://malabarroasters.example',
    });
    const app = createApp(env, {
      publicRepository: new StubPublicRepository(confirmedSettings),
      webDistDir: distDir,
    });

    const homeRes = await request(app).get('/');
    expect(homeRes.status).toBe(200);
    expect(homeRes.text).toContain('<title>Malabar Roasters — Single-estate coffee and wood-fired viennoiserie</title>');
    expect(homeRes.text).toContain('<link rel="canonical" href="https://malabarroasters.example/" />');
    expect(homeRes.text).toContain('"@type":"CafeOrCoffeeShop"');
    expect(homeRes.text).toContain('id="cafe-initial-settings"');

    const aboutRes = await request(app).get('/about');
    expect(aboutRes.status).toBe(200);
    expect(aboutRes.text).toContain('<title>About &amp; Story — Malabar Roasters</title>');
    expect(aboutRes.text).toContain('<link rel="canonical" href="https://malabarroasters.example/about" />');
    expect(aboutRes.text).toContain('"@type":"BreadcrumbList"');

    const unknownPageRes = await request(app).get('/non-existent-page');
    expect(unknownPageRes.status).toBe(404);
    expect(unknownPageRes.text).toContain('content="noindex, nofollow"');

    const missingApiRes = await request(app).get('/api/v1/unknown-endpoint');
    expect(missingApiRes.status).toBe(404);
    expect(missingApiRes.headers['content-type']).toContain('application/json');
  });
});
