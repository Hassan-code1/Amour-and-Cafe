import {
  ApiErrorResponseSchema,
  PROVISIONAL_MENU_CATALOG,
  PROVISIONAL_PUBLIC_SETTINGS,
  PublicOrderResponseSchema,
} from '@cafe/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { ProvisionalOrderRepository } from '../src/modules/orders/repository.js';
import { OrderService } from '../src/modules/orders/service.js';

// 2026-12-14 10:30 IST (05:00 UTC) — within default 08:00-22:00 IST opening hours.
const OPEN_CAFE_INSTANT = new Date('2026-12-14T05:00:00.000Z');
// 2026-12-14 23:30 IST (18:00 UTC) — outside default 08:00-22:00 IST opening hours.
const CLOSED_CAFE_INSTANT = new Date('2026-12-14T18:00:00.000Z');

const LATTE_ID = '00000000-0000-4000-8000-000000000301';
const POUR_OVER_ID = '00000000-0000-4000-8000-000000000302';
const COLD_BREW_SOLD_OUT_ID = '00000000-0000-4000-8000-000000000303';
const OPT_OAT_MILK_ID = '00000000-0000-4000-8000-000000000502';
const OPT_REGULAR_SIZE_ID = '00000000-0000-4000-8000-000000000503';
const OPT_UNAVAILABLE_CARDAMOM_ID = '00000000-0000-4000-8000-000000000507';

describe('public guest checkout & order tracking (/api/v1/orders)', () => {
  it('recalculates authoritative integer-paise totals, ignores tampered client prices/statuses, and hides phone/notes on tracking', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env, {
      now: () => OPEN_CAFE_INSTANT,
    });

    const createRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-pickup-valid-0001',
        fulfilmentType: 'PICKUP',
        customerName: 'Asha Rao',
        customerPhone: '9876543210',
        notes: 'Extra hot please — internal kitchen note',
        // Tampered client fields that must be completely ignored by the server:
        unitBasePricePaise: 100,
        subtotalPaise: 100,
        taxPaise: 0,
        totalPaise: 100,
        status: 'COMPLETED',
        paymentStatus: 'PAID',
        items: [
          {
            menuItemId: LATTE_ID,
            selectedOptionIds: [OPT_OAT_MILK_ID, OPT_REGULAR_SIZE_ID],
            quantity: 2,
          },
        ],
      });

    expect(createRes.status).toBe(201);
    const parsed = PublicOrderResponseSchema.safeParse(createRes.body);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const order = parsed.data.data;
    // (24000 + 4500 + 0) * 2 = 57000 paise inclusive of 5% tax (54286 + 2714)
    expect(order.totalPaise).toBe(57000);
    expect(order.subtotalPaise).toBe(54286);
    expect(order.taxPaise).toBe(2714);
    expect(order.status).toBe('PENDING');
    expect(order.paymentMethod).toBe('PAY_AT_COUNTER');
    expect(order.paymentStatus).toBe('UNPAID');
    expect(order.trackingToken.length).toBeGreaterThanOrEqual(32);
    expect(order.orderNumber).toMatch(/^ORD-20261214-/);

    // Ensure phone and notes are never returned in response JSON
    const serializedCreate = JSON.stringify(createRes.body);
    expect(serializedCreate).not.toContain('9876543210');
    expect(serializedCreate).not.toContain('Extra hot please');

    // Track via public endpoint
    const trackRes = await request(app).get(
      `/api/v1/orders/track/${order.trackingToken}`,
    );
    expect(trackRes.status).toBe(200);
    const parsedTrack = PublicOrderResponseSchema.parse(trackRes.body);
    expect(parsedTrack.data.orderNumber).toBe(order.orderNumber);
    expect(parsedTrack.data.items).toHaveLength(1);
    expect(parsedTrack.data.items[0]?.lineTotalPaise).toBe(57000);

    const serializedTrack = JSON.stringify(trackRes.body);
    expect(serializedTrack).not.toContain('9876543210');
    expect(serializedTrack).not.toContain('Extra hot please');
    expect(serializedTrack).not.toContain('customerPhone');
    expect(serializedTrack).not.toContain('notes');
  });

  it('supports DINE_IN orders with required tableLabel and rejects missing tableLabel', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env, { now: () => OPEN_CAFE_INSTANT });

    const missingTableRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-dinein-missing-table',
        fulfilmentType: 'DINE_IN',
        customerName: 'Vikram Nair',
        customerPhone: '+919876500001',
        items: [
          {
            menuItemId: POUR_OVER_ID,
            selectedOptionIds: [],
            quantity: 1,
          },
        ],
      });
    expect(missingTableRes.status).toBe(400);

    const validDineInRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-dinein-valid-0001',
        fulfilmentType: 'DINE_IN',
        tableLabel: 'T4',
        customerName: 'Vikram Nair',
        customerPhone: '+919876500001',
        items: [
          {
            menuItemId: POUR_OVER_ID,
            selectedOptionIds: [],
            quantity: 1,
          },
        ],
      });
    expect(validDineInRes.status).toBe(201);
    const parsed = PublicOrderResponseSchema.parse(validDineInRes.body);
    expect(parsed.data.fulfilmentType).toBe('DINE_IN');
    expect(parsed.data.tableLabel).toBe('T4');
    expect(parsed.data.totalPaise).toBe(26000);
  });

  it('rejects sold-out items, archived/unknown items, and invalid or unavailable options', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env, { now: () => OPEN_CAFE_INSTANT });

    // Sold-out item
    const soldOutRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-soldout-000000001',
        fulfilmentType: 'PICKUP',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [
          {
            menuItemId: COLD_BREW_SOLD_OUT_ID,
            selectedOptionIds: [],
            quantity: 1,
          },
        ],
      });
    expect(soldOutRes.status).toBe(409);
    expect(ApiErrorResponseSchema.parse(soldOutRes.body).error.code).toBe(
      'CONFLICT',
    );

    // Unknown/archived item
    const archivedRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-archived-00000001',
        fulfilmentType: 'PICKUP',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [
          {
            menuItemId: '00000000-0000-4000-8000-000000000305',
            selectedOptionIds: [],
            quantity: 1,
          },
        ],
      });
    expect(archivedRes.status).toBe(400);

    // Missing required options on House Latte
    const missingOptsRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-missing-opts-0001',
        fulfilmentType: 'PICKUP',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [
          {
            menuItemId: LATTE_ID,
            selectedOptionIds: [],
            quantity: 1,
          },
        ],
      });
    expect(missingOptsRes.status).toBe(400);

    // Unavailable option selected
    const unavailOptRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-unavail-opt-00001',
        fulfilmentType: 'PICKUP',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [
          {
            menuItemId: LATTE_ID,
            selectedOptionIds: [
              OPT_OAT_MILK_ID,
              OPT_REGULAR_SIZE_ID,
              OPT_UNAVAILABLE_CARDAMOM_ID,
            ],
            quantity: 1,
          },
        ],
      });
    expect(unavailOptRes.status).toBe(409);
  });

  it('prevents duplicate order submissions with idempotency keys', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env, { now: () => OPEN_CAFE_INSTANT });

    const payload = {
      idempotencyKey: 'idem-duplicate-test-001',
      fulfilmentType: 'PICKUP',
      customerName: 'Meera Krishnan',
      customerPhone: '9876543211',
      items: [
        {
          menuItemId: POUR_OVER_ID,
          selectedOptionIds: [],
          quantity: 1,
        },
      ],
    };

    const first = await request(app).post('/api/v1/orders').send(payload);
    expect(first.status).toBe(201);
    const firstOrder = PublicOrderResponseSchema.parse(first.body).data;

    // Identical replay returns existing order with 200 without creating a duplicate
    const second = await request(app).post('/api/v1/orders').send(payload);
    expect(second.status).toBe(200);
    const secondOrder = PublicOrderResponseSchema.parse(second.body).data;
    expect(secondOrder.orderNumber).toBe(firstOrder.orderNumber);
    expect(secondOrder.trackingToken).toBe(firstOrder.trackingToken);

    // Reusing the same idempotencyKey for a different order payload returns 409 CONFLICT
    const conflicting = await request(app)
      .post('/api/v1/orders')
      .send({
        ...payload,
        items: [
          {
            menuItemId: POUR_OVER_ID,
            selectedOptionIds: [],
            quantity: 2,
          },
        ],
      });
    expect(conflicting.status).toBe(409);
  });

  it('enforces opening hours, blackouts, and disabled fulfilment settings', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });

    // Outside opening hours
    const closedApp = createApp(env, { now: () => CLOSED_CAFE_INSTANT });
    const closedRes = await request(closedApp)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-closed-hours-0001',
        fulfilmentType: 'PICKUP',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [{ menuItemId: POUR_OVER_ID, selectedOptionIds: [], quantity: 1 }],
      });
    expect(closedRes.status).toBe(409);

    // Blackout date blocking orders
    const blackoutRepo = new ProvisionalOrderRepository({
      settings: {
        ...PROVISIONAL_PUBLIC_SETTINGS,
        upcomingBlackouts: [
          {
            date: '2026-12-14',
            reason: 'Private Roast Event',
            ordersBlocked: true,
            reservationsBlocked: false,
          },
        ],
      },
      menuItems: PROVISIONAL_MENU_CATALOG.items,
    });
    const blackoutApp = createApp(env, {
      orderRepository: blackoutRepo,
      now: () => OPEN_CAFE_INSTANT,
    });
    const blackoutRes = await request(blackoutApp)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-blackout-test-001',
        fulfilmentType: 'PICKUP',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [{ menuItemId: POUR_OVER_ID, selectedOptionIds: [], quantity: 1 }],
      });
    expect(blackoutRes.status).toBe(409);
    expect(ApiErrorResponseSchema.parse(blackoutRes.body).error.message).toContain(
      'Private Roast Event',
    );

    // Disabled DINE_IN fulfilment
    blackoutRepo.setSettings({
      ...PROVISIONAL_PUBLIC_SETTINGS,
      dineInEnabled: false,
    });
    const disabledDineInRes = await request(blackoutApp)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'idem-disabled-dinein-1',
        fulfilmentType: 'DINE_IN',
        tableLabel: 'T2',
        customerName: 'Guest',
        customerPhone: '9876543210',
        items: [{ menuItemId: POUR_OVER_ID, selectedOptionIds: [], quantity: 1 }],
      });
    expect(disabledDineInRes.status).toBe(409);
  });

  it('rejects invalid or unknown tracking tokens uniformly with 404', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const shortTokenRes = await request(app).get('/api/v1/orders/track/short');
    expect(shortTokenRes.status).toBe(404);
    expect(ApiErrorResponseSchema.parse(shortTokenRes.body).error.code).toBe(
      'NOT_FOUND',
    );

    const unknownTokenRes = await request(app).get(
      '/api/v1/orders/track/unknown-token-000000000000000000',
    );
    expect(unknownTokenRes.status).toBe(404);
    expect(ApiErrorResponseSchema.parse(unknownTokenRes.body).error.code).toBe(
      'NOT_FOUND',
    );
  });

  it('enforces valid order status transitions and rejects invalid transitions', async () => {
    const repo = new ProvisionalOrderRepository();
    const service = new OrderService(repo, () => OPEN_CAFE_INSTANT);

    const seedOrderId = '00000000-0000-4000-8000-000000000601'; // seeded in PREPARING
    await expect(
      service.transitionOrderStatus(seedOrderId, 'PENDING'),
    ).rejects.toThrow(/Cannot transition order from PREPARING to PENDING/);

    const ready = await service.transitionOrderStatus(seedOrderId, 'READY');
    expect(ready.status).toBe('READY');

    const completed = await service.transitionOrderStatus(
      seedOrderId,
      'COMPLETED',
    );
    expect(completed.status).toBe('COMPLETED');

    await expect(
      service.transitionOrderStatus(seedOrderId, 'CANCELLED'),
    ).rejects.toThrow(/Cannot transition order from COMPLETED to CANCELLED/);
  });

  it('rate-limits public order creation and tracking endpoints', async () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      ORDER_RATE_LIMIT_MAX: '2',
      TRACKING_RATE_LIMIT_MAX: '2',
    });
    const app = createApp(env, { now: () => OPEN_CAFE_INSTANT });

    const body = {
      idempotencyKey: 'idem-ratelimit-0000001',
      fulfilmentType: 'PICKUP',
      customerName: 'Guest',
      customerPhone: '9876543210',
      items: [{ menuItemId: POUR_OVER_ID, selectedOptionIds: [], quantity: 1 }],
    };

    const r1 = await request(app).post('/api/v1/orders').send(body);
    expect(r1.status).toBe(201);
    const r2 = await request(app).post('/api/v1/orders').send(body);
    expect(r2.status).toBe(200);
    const r3 = await request(app).post('/api/v1/orders').send(body);
    expect(r3.status).toBe(429);
    expect(ApiErrorResponseSchema.parse(r3.body).error.code).toBe(
      'RATE_LIMITED',
    );

    const token = 'seed-track-order-pickup-00000000000001';
    expect((await request(app).get(`/api/v1/orders/track/${token}`)).status).toBe(
      200,
    );
    expect((await request(app).get(`/api/v1/orders/track/${token}`)).status).toBe(
      200,
    );
    const t3 = await request(app).get(`/api/v1/orders/track/${token}`);
    expect(t3.status).toBe(429);
    expect(ApiErrorResponseSchema.parse(t3.body).error.code).toBe(
      'RATE_LIMITED',
    );
  });
});
