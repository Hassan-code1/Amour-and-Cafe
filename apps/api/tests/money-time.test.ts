import { describe, expect, it } from 'vitest';
import {
  calculateOrderLineTotalPaise,
  calculateOrderTotalsPaise,
} from '../src/lib/money.js';
import {
  formatDateOnlyUtc,
  getCafeDayOfWeek,
  parseDateOnlyUtc,
  toCafeDateString,
  toCafeTimeString,
} from '../src/lib/time.js';

describe('integer paise money helpers', () => {
  it('computes line totals accurately in integer paise', () => {
    // 240.00 INR + 45.00 INR oat milk, qty 2 = 570.00 INR = 57000 paise
    expect(calculateOrderLineTotalPaise(24000, [4500, 0], 2)).toBe(57000);
  });

  it('rejects floating-point or invalid quantities/prices', () => {
    expect(() => calculateOrderLineTotalPaise(240.5, [], 1)).toThrow(
      /non-negative integer/,
    );
    expect(() => calculateOrderLineTotalPaise(24000, [], 0)).toThrow(
      /positive integer/,
    );
    expect(() => calculateOrderLineTotalPaise(-100, [], 1)).toThrow(
      /non-negative integer/,
    );
  });

  it('calculates tax-inclusive and tax-exclusive order totals cleanly', () => {
    const inclusive = calculateOrderTotalsPaise({
      lineTotalsPaise: [10500],
      taxRateBps: 500,
      pricesIncludeTax: true,
    });
    expect(inclusive).toEqual({
      subtotalPaise: 10000,
      taxPaise: 500,
      totalPaise: 10500,
    });

    const exclusive = calculateOrderTotalsPaise({
      lineTotalsPaise: [10000],
      taxRateBps: 500,
      pricesIncludeTax: false,
    });
    expect(exclusive).toEqual({
      subtotalPaise: 10000,
      taxPaise: 500,
      totalPaise: 10500,
    });
  });
});

describe('cafe timezone helpers', () => {
  it('converts UTC instants to Asia/Kolkata calendar date, time, and weekday', () => {
    // 2026-12-14T19:00:00Z is 2026-12-15 00:30 in Asia/Kolkata (Tuesday = 2)
    const utcInstant = new Date('2026-12-14T19:00:00.000Z');

    expect(toCafeDateString(utcInstant, 'Asia/Kolkata')).toBe('2026-12-15');
    expect(toCafeTimeString(utcInstant, 'Asia/Kolkata')).toBe('00:30');
    expect(getCafeDayOfWeek(utcInstant, 'Asia/Kolkata')).toBe(2);
  });

  it('round-trips YYYY-MM-DD calendar dates in UTC midnight for @db.Date', () => {
    const date = parseDateOnlyUtc('2026-12-20');
    expect(date.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(formatDateOnlyUtc(date)).toBe('2026-12-20');
  });

  it('rejects invalid calendar dates and unknown timezones', () => {
    expect(() => parseDateOnlyUtc('2026-02-30')).toThrow(
      /Non-existent calendar date/,
    );
    expect(() => toCafeDateString(new Date(), 'Mars/Olympus')).toThrow(
      /Invalid IANA timezone/,
    );
  });
});
