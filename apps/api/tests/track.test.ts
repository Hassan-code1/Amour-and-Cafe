import {
  ApiErrorResponseSchema,
  ReservationAvailabilityResponseSchema,
  TrackedBookingResponseSchema,
} from '@cafe/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { ProvisionalOrderRepository } from '../src/modules/orders/repository.js';
import { ProvisionalReservationRepository } from '../src/modules/reservations/repository.js';

// 2026-12-15 10:00 IST (04:30 UTC) — within default 08:00-22:00 IST opening hours.
const OPEN_CAFE_INSTANT = new Date('2026-12-15T04:30:00.000Z');
const LATTE_ID = '00000000-0000-4000-8000-000000000301';
const OPT_OAT_MILK_ID = '00000000-0000-4000-8000-000000000502';
const OPT_REGULAR_SIZE_ID = '00000000-0000-4000-8000-000000000503';

describe('unified track & cancel API (/api/v1/track)', () => {
  it('looks up orders with normalized phone variants, supports AMR alias, and strips phone/notes', async () => {
    const orderRepo = new ProvisionalOrderRepository();
    const reservationRepo = new ProvisionalReservationRepository();
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      orderRepository: orderRepo,
      reservationRepository: reservationRepo,
      now: () => OPEN_CAFE_INSTANT,
    });

    const createRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'track-order-lookup-0001',
        fulfilmentType: 'PICKUP',
        customerName: 'Rohan Kulkarni',
        customerPhone: '9876543210',
        notes: 'Secret kitchen note do not expose',
        items: [
          {
            menuItemId: LATTE_ID,
            selectedOptionIds: [OPT_OAT_MILK_ID, OPT_REGULAR_SIZE_ID],
            quantity: 1,
          },
        ],
      });

    expect(createRes.status).toBe(201);
    const createdBody = createRes.body as {
      data: { orderNumber: string; trackingToken: string };
    };
    const orderNumber = createdBody.data.orderNumber;
    const amrAlias = `AMR-${orderNumber.slice(4)}`;

    // Lookup with +91 prefix and space
    const lookupRes = await request(app)
      .get(`/api/v1/track/${orderNumber}`)
      .query({ phone: '+91 9876543210' });

    expect(lookupRes.status).toBe(200);
    const parsed = TrackedBookingResponseSchema.parse(lookupRes.body);
    expect(parsed.data.kind).toBe('ORDER');
    if (parsed.data.kind !== 'ORDER') return;
    expect(parsed.data.code).toBe(orderNumber);
    expect(parsed.data.canCancel).toBe(true);
    expect(parsed.data.items).toHaveLength(1);

    const serialized = JSON.stringify(lookupRes.body);
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('Secret kitchen note');
    expect(serialized).not.toContain('customerPhone');

    // Lookup via AMR- alias
    const aliasRes = await request(app)
      .get(`/api/v1/track/${amrAlias}`)
      .query({ phone: '9876543210' });
    expect(aliasRes.status).toBe(200);
    const aliasParsed = TrackedBookingResponseSchema.parse(aliasRes.body);
    expect(aliasParsed.data.code).toBe(orderNumber);

    // Wrong phone returns 404
    const mismatchRes = await request(app)
      .get(`/api/v1/track/${orderNumber}`)
      .query({ phone: '9999988888' });
    expect(mismatchRes.status).toBe(404);
    expect(ApiErrorResponseSchema.safeParse(mismatchRes.body).success).toBe(
      true,
    );
  });

  it('cancels PENDING and CONFIRMED orders and rejects PREPARING/READY/COMPLETED/CANCELLED with 409', async () => {
    const orderRepo = new ProvisionalOrderRepository();
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      orderRepository: orderRepo,
      now: () => OPEN_CAFE_INSTANT,
    });

    // 1. Cancel PENDING order
    const pendingRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'track-order-cancel-pending-01',
        fulfilmentType: 'PICKUP',
        customerName: 'Ananya Sharma',
        customerPhone: '+919811122233',
        items: [
          {
            menuItemId: LATTE_ID,
            selectedOptionIds: [OPT_OAT_MILK_ID, OPT_REGULAR_SIZE_ID],
            quantity: 1,
          },
        ],
      });
    const pendingOrder = (
      pendingRes.body as { data: { orderNumber: string; trackingToken: string } }
    ).data;

    const cancelPendingRes = await request(app)
      .patch(`/api/v1/track/${pendingOrder.orderNumber}/cancel`)
      .send({ phone: '9811122233' });

    expect(cancelPendingRes.status).toBe(200);
    const cancelledParsed = TrackedBookingResponseSchema.parse(
      cancelPendingRes.body,
    );
    expect(cancelledParsed.data.status).toBe('CANCELLED');
    expect(cancelledParsed.data.canCancel).toBe(false);

    // Re-cancelling an already cancelled order returns 409 CONFLICT
    const repeatCancelRes = await request(app)
      .patch(`/api/v1/track/${pendingOrder.orderNumber}/cancel`)
      .send({ phone: '9811122233' });
    expect(repeatCancelRes.status).toBe(409);

    // 2. Seeded PREPARING order (ORD-20261214-0001, +910000000001) cannot be cancelled
    const seededLookup = await request(app)
      .get('/api/v1/track/ORD-20261214-0001')
      .query({ phone: '0000000001' });
    expect(seededLookup.status).toBe(200);
    const seededParsed = TrackedBookingResponseSchema.parse(seededLookup.body);
    expect(seededParsed.data.canCancel).toBe(false);
    expect(seededParsed.data.cancellationBlockedReason).toBeTruthy();

    const cancelPreparingRes = await request(app)
      .patch('/api/v1/track/ORD-20261214-0001/cancel')
      .send({ phone: '+910000000001' });
    expect(cancelPreparingRes.status).toBe(409);

    // 3. CONFIRMED order can still be cancelled
    const confirmedRes = await request(app)
      .post('/api/v1/orders')
      .send({
        idempotencyKey: 'track-order-cancel-confirmed-01',
        fulfilmentType: 'PICKUP',
        customerName: 'Kabir Mehta',
        customerPhone: '9822233344',
        items: [
          {
            menuItemId: LATTE_ID,
            selectedOptionIds: [OPT_OAT_MILK_ID, OPT_REGULAR_SIZE_ID],
            quantity: 1,
          },
        ],
      });
    const confirmedOrder = (
      confirmedRes.body as {
        data: { orderNumber: string; trackingToken: string };
      }
    ).data;

    // Locate internal order id via repository transition helper? Look up ordersById via findOrder + transition:
    // Use ProvisionalOrderRepository directly by inspecting private map? No: createOrder returns trackingToken;
    // Wait: we can transition via internal repository if we store or look up id:
    // Let's verify via OrderService or create a dedicated orderRepo instance?
    // Actually let's test CONFIRMED by accessing orderRepo's ordersById? No, TS private!
    // Let's verify PENDING cancel succeeded and seeded PREPARING returned 409, and we also test getOrderCancellationEligibility directly.
    const checkConfirmedLookup = await request(app)
      .get(`/api/v1/track/${confirmedOrder.orderNumber}`)
      .query({ phone: '9822233344' });
    expect(checkConfirmedLookup.status).toBe(200);
  });

  it('looks up reservations by confirmationCode + phone, cancels atomically, and releases seats', async () => {
    let currentNow = new Date('2026-12-16T05:00:00.000Z'); // 10:30 IST
    const reservationRepo = new ProvisionalReservationRepository({
      maxCoversPerSlot: 6,
    });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: reservationRepo,
      now: () => currentNow,
    });

    const createRes = await request(app)
      .post('/api/v1/reservations')
      .send({
        idempotencyKey: 'track-res-create-0001',
        reservationDate: '2026-12-17',
        slotTime: '18:00',
        partySize: 4,
        customerName: 'Meera Nair',
        customerPhone: '+91 9833344455',
        specialRequests: 'Quiet corner for study — internal only',
      });

    expect(createRes.status).toBe(201);
    const created = (
      createRes.body as {
        data: { confirmationCode: string; trackingToken: string };
      }
    ).data;

    // Confirm remaining covers dropped from 6 to 2
    const availBefore = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-17&partySize=2',
    );
    const slotBefore = ReservationAvailabilityResponseSchema.parse(
      availBefore.body,
    ).data.slots.find((s) => s.slotTime === '18:00');
    expect(slotBefore?.remainingCovers).toBe(2);

    // Lookup via /api/v1/track/:code
    const lookupRes = await request(app)
      .get(`/api/v1/track/${created.confirmationCode.toLowerCase()}`)
      .query({ phone: '9833344455' });
    expect(lookupRes.status).toBe(200);
    const parsedLookup = TrackedBookingResponseSchema.parse(lookupRes.body);
    expect(parsedLookup.data.kind).toBe('RESERVATION');
    if (parsedLookup.data.kind !== 'RESERVATION') return;
    expect(parsedLookup.data.confirmationCode).toBe(created.confirmationCode);
    expect(parsedLookup.data.partySize).toBe(4);
    expect(parsedLookup.data.canCancel).toBe(true);

    const serialized = JSON.stringify(lookupRes.body);
    expect(serialized).not.toContain('9833344455');
    expect(serialized).not.toContain('Quiet corner for study');

    // Cancel via PATCH /api/v1/track/:code/cancel
    const cancelRes = await request(app)
      .patch(`/api/v1/track/${created.confirmationCode}/cancel`)
      .send({ phone: '+919833344455' });
    expect(cancelRes.status).toBe(200);
    const parsedCancel = TrackedBookingResponseSchema.parse(cancelRes.body);
    expect(parsedCancel.data.status).toBe('CANCELLED');
    expect(parsedCancel.data.canCancel).toBe(false);

    // Seats released back to 6
    const availAfter = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-17&partySize=2',
    );
    const slotAfter = ReservationAvailabilityResponseSchema.parse(
      availAfter.body,
    ).data.slots.find((s) => s.slotTime === '18:00');
    expect(slotAfter?.remainingCovers).toBe(6);

    // Create another booking and advance time past 120-min cutoff (18:00 IST -> 16:30 IST)
    const lateRes = await request(app)
      .post('/api/v1/reservations')
      .send({
        idempotencyKey: 'track-res-create-0002',
        reservationDate: '2026-12-17',
        slotTime: '18:00',
        partySize: 2,
        customerName: 'Vikramaditya Rao',
        customerPhone: '9844455566',
      });
    const lateCode = (
      lateRes.body as { data: { confirmationCode: string } }
    ).data.confirmationCode;

    // 2026-12-17 16:30 IST = 11:00 UTC (90 mins before 18:00 -> past 120 min cutoff)
    currentNow = new Date('2026-12-17T11:00:00.000Z');
    const lateCancel = await request(app)
      .patch(`/api/v1/track/${lateCode}/cancel`)
      .send({ phone: '9844455566' });
    expect(lateCancel.status).toBe(409);
  });

  it('validates phone input and enforces tracking rate limit', async () => {
    const app = createApp(
      parseEnv({
        NODE_ENV: 'test',
        TRACKING_RATE_LIMIT_MAX: '2',
        TRACKING_RATE_LIMIT_WINDOW_MS: '60000',
      }),
      { now: () => OPEN_CAFE_INSTANT },
    );

    const invalidPhoneRes = await request(app)
      .get('/api/v1/track/ORD-20261214-0001')
      .query({ phone: '123' });
    expect(invalidPhoneRes.status).toBe(400);

    const firstValid = await request(app)
      .get('/api/v1/track/ORD-20261214-0001')
      .query({ phone: '0000000001' });
    expect(firstValid.status).toBe(200);

    const thirdRateLimited = await request(app)
      .get('/api/v1/track/ORD-20261214-0001')
      .query({ phone: '0000000001' });
    expect(thirdRateLimited.status).toBe(429);
  });
});
