import { describe, expect, it } from 'vitest';
import {
  formatTime12h,
  getCafeNowStatus,
  hasPlaceholderValues,
  PROVISIONAL_PUBLIC_SETTINGS,
  PublicSettingsResponseSchema,
} from '../src/public.js';
import {
  buildRobotsTxt,
  buildSeoMetadata,
  buildSitemapXml,
  serializeJsonForScriptTag,
} from '../src/seo.js';

describe('public settings schemas and helpers', () => {
  it('validates PROVISIONAL_PUBLIC_SETTINGS response envelope and placeholder detection', () => {
    const parsed = PublicSettingsResponseSchema.safeParse({
      data: PROVISIONAL_PUBLIC_SETTINGS,
    });
    expect(parsed.success).toBe(true);
    expect(hasPlaceholderValues(PROVISIONAL_PUBLIC_SETTINGS)).toBe(false);
    expect(
      hasPlaceholderValues({
        cafeName: '[PLACEHOLDER] Cafe Name',
        tagline: 'Coffee',
        storyCopy: 'Story',
        address: 'Pending',
        phone: '+910000000000',
        email: 'hello@example.test',
      }),
    ).toBe(true);
  });

  it('detects confirmed non-placeholder business info accurately', () => {
    expect(
      hasPlaceholderValues({
        cafeName: 'Roastery House',
        tagline: 'Single-origin espresso and bakery',
        storyCopy: 'Founded in Indiranagar in 2022.',
        address: '12 100 Feet Road, Indiranagar, Bengaluru 560038',
        phone: '+918041234567',
        email: 'visit@roasteryhouse.in',
      }),
    ).toBe(false);
  });

  it('formats 24h HH:mm strings into readable 12h clock strings', () => {
    expect(formatTime12h('08:00')).toBe('8:00 AM');
    expect(formatTime12h('12:30')).toBe('12:30 PM');
    expect(formatTime12h('22:00')).toBe('10:00 PM');
    expect(formatTime12h('00:15')).toBe('12:15 AM');
  });

  it('computes open/closed status in cafe timezone and respects blackouts', () => {
    // 2026-12-14 10:00 IST is 2026-12-14T04:30:00Z
    const openInstant = new Date('2026-12-14T04:30:00.000Z');
    const openStatus = getCafeNowStatus(PROVISIONAL_PUBLIC_SETTINGS, openInstant);
    expect(openStatus.dateString).toBe('2026-12-14');
    expect(openStatus.timeString).toBe('10:00');
    expect(openStatus.dayOfWeek).toBe(1);
    expect(openStatus.isOpenNow).toBe(true);

    // 2026-12-14 23:00 IST is 2026-12-14T17:30:00Z
    const closedInstant = new Date('2026-12-14T17:30:00.000Z');
    const closedStatus = getCafeNowStatus(PROVISIONAL_PUBLIC_SETTINGS, closedInstant);
    expect(closedStatus.isOpenNow).toBe(false);

    // Blackout overrides open hours
    const blackoutSettings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      upcomingBlackouts: [
        {
          date: '2026-12-14',
          reason: 'Maintenance',
          ordersBlocked: true,
          reservationsBlocked: true,
        },
      ],
    };
    expect(getCafeNowStatus(blackoutSettings, openInstant).isOpenNow).toBe(false);
  });

  it('omits CafeOrCoffeeShop JSON-LD when settings are provisional and emits accurate schema when confirmed', () => {
    const provisionalHome = buildSeoMetadata(
      '/',
      {
        ...PROVISIONAL_PUBLIC_SETTINGS,
        isProvisional: true,
      },
      'https://cafe.example.com',
    );
    expect(provisionalHome.canonicalUrl).toBe('https://cafe.example.com/');
    expect(provisionalHome.robots).toBe('index, follow');
    expect(
      provisionalHome.jsonLd.some((item) => item['@type'] === 'CafeOrCoffeeShop'),
    ).toBe(false);

    const confirmedSettings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      cafeName: 'Kaveri Coffee House',
      tagline: 'Filter coffee and sourdough',
      storyCopy: 'Neighborhood roastery.',
      address: '42 Church Street, Bengaluru',
      phone: '+918041234567',
      email: 'hello@kavericoffee.in',
      isProvisional: false,
    };
    const confirmedHome = buildSeoMetadata(
      '/',
      confirmedSettings,
      'https://kavericoffee.in',
    );
    const cafeSchema = confirmedHome.jsonLd.find(
      (item) => item['@type'] === 'CafeOrCoffeeShop',
    );
    expect(cafeSchema).toBeDefined();
    expect(cafeSchema?.name).toBe('Kaveri Coffee House');
    expect(cafeSchema?.aggregateRating).toBeUndefined();
    expect(cafeSchema?.review).toBeUndefined();
  });

  it('builds valid sitemap.xml, robots.txt, and XSS-safe script JSON', () => {
    const sitemap = buildSitemapXml('https://cafe.example.com', '2026-12-14');
    expect(sitemap).toContain('<loc>https://cafe.example.com/</loc>');
    expect(sitemap).toContain('<loc>https://cafe.example.com/about</loc>');
    expect(sitemap).toContain('<loc>https://cafe.example.com/hours</loc>');
    expect(sitemap).toContain('<loc>https://cafe.example.com/location</loc>');
    expect(sitemap).toContain('<loc>https://cafe.example.com/contact</loc>');
    expect(sitemap).toContain('<loc>https://cafe.example.com/policies</loc>');
    expect(sitemap).not.toContain('/admin');

    const robots = buildRobotsTxt('https://cafe.example.com');
    expect(robots).toContain('Disallow: /admin/');
    expect(robots).toContain('Disallow: /orders/track/');
    expect(robots).toContain('Disallow: /reservations/track/');
    expect(robots).toContain('Sitemap: https://cafe.example.com/sitemap.xml');

    const serialized = serializeJsonForScriptTag({ text: '</script><script>alert(1)' });
    expect(serialized).not.toContain('</script>');
  });
});
