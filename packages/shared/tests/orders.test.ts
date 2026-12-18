import { describe, expect, it } from 'vitest';
import {
  CreateOrderRequestSchema,
  normalizeCustomerPhone,
  PublicOrderResponseSchema,
  TRACKING_TOKEN_REGEX,
} from '../src/orders.js';

describe('shared order schemas and phone normalization', () => {
  it('normalizes 10-digit Indian mobile numbers and international E.164 numbers', () => {
    expect(normalizeCustomerPhone('98765 43210')).toBe('+919876543210');
    expect(normalizeCustomerPhone('919876543210')).toBe('+919876543210');
    expect(normalizeCustomerPhone('+91 98765-43210')).toBe('+919876543210');
    expect(normalizeCustomerPhone('+44 7700 900077')).toBe('+447700900077');
    expect(normalizeCustomerPhone('123')).toBeNull();
    expect(normalizeCustomerPhone('abc-not-phone')).toBeNull();
  });

  it('requires tableLabel for DINE_IN and rejects empty carts', () => {
    const missingTable = CreateOrderRequestSchema.safeParse({
      idempotencyKey: 'idem-key-1234567890',
      fulfilmentType: 'DINE_IN',
      customerName: 'Asha Rao',
      customerPhone: '9876543210',
      items: [{ menuItemId: 'item-1', selectedOptionIds: [], quantity: 1 }],
    });
    expect(missingTable.success).toBe(false);

    const validPickup = CreateOrderRequestSchema.safeParse({
      idempotencyKey: 'idem-key-1234567890',
      fulfilmentType: 'PICKUP',
      customerName: 'Asha Rao',
      customerPhone: '9876543210',
      items: [{ menuItemId: 'item-1', selectedOptionIds: [], quantity: 1 }],
    });
    expect(validPickup.success).toBe(true);

    const emptyCart = CreateOrderRequestSchema.safeParse({
      idempotencyKey: 'idem-key-1234567890',
      fulfilmentType: 'PICKUP',
      customerName: 'Asha Rao',
      customerPhone: '9876543210',
      items: [],
    });
    expect(emptyCart.success).toBe(false);
  });

  it('validates tracking tokens and public order response without phone/notes fields', () => {
    expect(TRACKING_TOKEN_REGEX.test('short')).toBe(false);
    expect(TRACKING_TOKEN_REGEX.test('valid_token_with_entropy_12345')).toBe(
      true,
    );

    const parsed = PublicOrderResponseSchema.safeParse({
      data: {
        orderNumber: 'ORD-20261214-AABBCC',
        trackingToken: 'valid_token_with_entropy_12345',
        fulfilmentType: 'PICKUP',
        tableLabel: null,
        customerName: 'Asha Rao',
        status: 'PENDING',
        paymentMethod: 'PAY_AT_COUNTER',
        paymentStatus: 'UNPAID',
        currency: 'INR',
        subtotalPaise: 24762,
        taxPaise: 1238,
        totalPaise: 26000,
        estimatedReadyAt: '2026-12-14T10:20:00.000Z',
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
        items: [
          {
            id: 'line-1',
            itemNameSnapshot: 'Pour Over',
            unitBasePricePaise: 26000,
            selectedOptionsSnapshot: [],
            quantity: 1,
            lineTotalPaise: 26000,
          },
        ],
      },
    });
    expect(parsed.success).toBe(true);
  });
});
