import { describe, expect, it } from 'vitest';
import {
  CreateReservationRequestSchema,
  isValidCalendarDateString,
  PROVISIONAL_PUBLIC_SETTINGS,
  ReservationAvailabilityQuerySchema,
} from '../src/index.js';
import { buildSeoMetadata, buildSitemapXml } from '../src/seo.js';

describe('reservation shared schemas and SEO routes', () => {
  it('validates calendar dates and rejects non-existent calendar dates', () => {
    expect(isValidCalendarDateString('2026-12-20')).toBe(true);
    expect(isValidCalendarDateString('2026-02-29')).toBe(false);
    expect(isValidCalendarDateString('2026-13-01')).toBe(false);

    expect(
      ReservationAvailabilityQuerySchema.safeParse({
        date: '2026-12-20',
        partySize: '4',
      }).success,
    ).toBe(true);

    expect(
      ReservationAvailabilityQuerySchema.safeParse({
        date: '2026-02-30',
        partySize: '2',
      }).success,
    ).toBe(false);
  });

  it('validates reservation creation input and phone numbers', () => {
    const valid = CreateReservationRequestSchema.safeParse({
      idempotencyKey: 'idem-res-shared-test-001',
      reservationDate: '2026-12-20',
      slotTime: '18:00',
      partySize: 2,
      customerName: 'Kavya Menon',
      customerPhone: '9876543210',
      specialRequests: 'Quiet corner table',
    });
    expect(valid.success).toBe(true);

    const badPhone = CreateReservationRequestSchema.safeParse({
      idempotencyKey: 'idem-res-shared-test-002',
      reservationDate: '2026-12-20',
      slotTime: '18:00',
      partySize: 2,
      customerName: 'Kavya Menon',
      customerPhone: '123',
    });
    expect(badPhone.success).toBe(false);
  });

  it('includes /reserve in sitemap and SEO metadata while keeping tracking noindex', () => {
    const sitemap = buildSitemapXml('https://cafe.example.com', '2026-12-14');
    expect(sitemap).toContain('<loc>https://cafe.example.com/reserve</loc>');

    const reserveMeta = buildSeoMetadata(
      '/reserve',
      PROVISIONAL_PUBLIC_SETTINGS,
      'https://cafe.example.com',
    );
    expect(reserveMeta.robots).toBe('index, follow');
    expect(reserveMeta.title).toContain('Reserve a Table');

    const trackMeta = buildSeoMetadata(
      '/reservations/track/sample-token-123456',
      PROVISIONAL_PUBLIC_SETTINGS,
      'https://cafe.example.com',
    );
    expect(trackMeta.robots).toBe('noindex, nofollow');
  });
});
