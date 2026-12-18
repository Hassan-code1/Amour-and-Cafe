import { describe, expect, it } from 'vitest';
import {
  AdminRoleSchema,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  FulfilmentTypeSchema,
  HealthResponseSchema,
  OrderStatusSchema,
  PaymentMethodSchema,
  ReservationStatusSchema,
} from '../src/index.js';

describe('shared schemas and domain enums', () => {
  it('validates a standard health response envelope', () => {
    const payload = {
      data: {
        status: 'ok' as const,
        service: 'cafe-api' as const,
        environment: 'test' as const,
        timestamp: '2026-12-14T15:30:00.000Z',
        uptimeSeconds: 12,
      },
    };

    const parsed = HealthResponseSchema.parse(payload);
    expect(parsed).toEqual(payload);
  });

  it('rejects invalid health status values', () => {
    const result = HealthResponseSchema.safeParse({
      data: {
        status: 'degraded',
        service: 'cafe-api',
        environment: 'development',
        timestamp: '2026-12-14T15:30:00.000Z',
        uptimeSeconds: 0,
      },
    });

    expect(result.success).toBe(false);
  });

  it('exposes locked V1 enums and defaults', () => {
    expect(AdminRoleSchema.options).toEqual(['OWNER', 'STAFF']);
    expect(FulfilmentTypeSchema.options).toEqual(['PICKUP', 'DINE_IN']);
    expect(OrderStatusSchema.options).toContain('PENDING');
    expect(PaymentMethodSchema.options).toEqual(['PAY_AT_COUNTER']);
    expect(ReservationStatusSchema.options).toContain('CONFIRMED');
    expect(DEFAULT_TIMEZONE).toBe('Asia/Kolkata');
    expect(DEFAULT_CURRENCY).toBe('INR');
  });
});
