import {
  ApiErrorResponseSchema,
  PROVISIONAL_PUBLIC_SETTINGS,
  PublicReservationResponseSchema,
  RESERVATION_CONFIRMATION_CODE_REGEX,
  ReservationAvailabilityResponseSchema,
  ReservationConflictDetailsSchema,
} from '@cafe/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { ProvisionalReservationRepository } from '../src/modules/reservations/repository.js';

// 2026-12-15 10:00 IST (04:30 UTC)
const FIXED_NOW_IST_10AM = new Date('2026-12-15T04:30:00.000Z');

describe('slot-based reservation API (/api/v1/reservations)', () => {
  it('calculates slots from business hours, slot interval, and reservation duration in cafe timezone', async () => {
    const settings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      timezone: 'Asia/Kolkata',
      slotIntervalMinutes: 30,
      slotDurationMinutes: 90,
      minBookingNoticeMinutes: 60,
      businessHours: PROVISIONAL_PUBLIC_SETTINGS.businessHours.map((entry) =>
        entry.dayOfWeek === 3 // Wednesday 2026-12-16
          ? { ...entry, isOpen: true, openTime: '09:00', closeTime: '12:00' }
          : entry,
      ),
    };

    const repo = new ProvisionalReservationRepository({
      settings,
      maxCoversPerSlot: 12,
    });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => FIXED_NOW_IST_10AM,
    });

    const res = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-16&partySize=2',
    );
    expect(res.status).toBe(200);
    const parsed = ReservationAvailabilityResponseSchema.parse(res.body).data;

    // 09:00..12:00 with 90m duration & 30m interval -> last start is 10:30 (ends 12:00)
    expect(parsed.slots.map((s) => s.slotTime)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
    ]);
    expect(parsed.slots.every((s) => s.available && s.remainingCovers === 12)).toBe(
      true,
    );
  });

  it('rejects closed days, blackout dates, and dates outside bookingAdvanceDays', async () => {
    const settings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      bookingAdvanceDays: 7,
      businessHours: PROVISIONAL_PUBLIC_SETTINGS.businessHours.map((entry) =>
        entry.dayOfWeek === 3 // Wednesday 2026-12-16 closed
          ? { ...entry, isOpen: false }
          : entry,
      ),
      upcomingBlackouts: [
        {
          date: '2026-12-17',
          reason: 'Private Roastery Maintenance',
          ordersBlocked: false,
          reservationsBlocked: true,
        },
      ],
    };

    const repo = new ProvisionalReservationRepository({ settings });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => FIXED_NOW_IST_10AM,
    });

    // Closed day
    const closedAvail = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-16&partySize=2',
    );
    expect(closedAvail.status).toBe(200);
    const closedData =
      ReservationAvailabilityResponseSchema.parse(closedAvail.body).data;
    expect(closedData.isBookableDate).toBe(false);
    expect(closedData.unavailableReason).toBe('CLOSED_DAY');
    expect(closedData.slots).toEqual([]);

    const closedPost = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-closed-day-00001',
      reservationDate: '2026-12-16',
      slotTime: '18:00',
      partySize: 2,
      customerName: 'Rohan Das',
      customerPhone: '9876543210',
    });
    expect(closedPost.status).toBe(409);

    // Blackout date
    const blackoutAvail = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-17&partySize=2',
    );
    expect(blackoutAvail.status).toBe(200);
    const blackoutData =
      ReservationAvailabilityResponseSchema.parse(blackoutAvail.body).data;
    expect(blackoutData.isBookableDate).toBe(false);
    expect(blackoutData.unavailableReason).toBe('BLACKOUT_DATE');
    expect(blackoutData.unavailableMessage).toContain(
      'Private Roastery Maintenance',
    );

    const blackoutPost = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-blackout-day-0001',
      reservationDate: '2026-12-17',
      slotTime: '18:00',
      partySize: 2,
      customerName: 'Rohan Das',
      customerPhone: '9876543210',
    });
    expect(blackoutPost.status).toBe(409);

    // Past date & beyond advance window
    const pastAvail = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-14&partySize=2',
    );
    expect(
      ReservationAvailabilityResponseSchema.parse(pastAvail.body).data
        .unavailableReason,
    ).toBe('PAST_DATE');

    const farAvail = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-25&partySize=2',
    );
    expect(
      ReservationAvailabilityResponseSchema.parse(farAvail.body).data
        .unavailableReason,
    ).toBe('BEYOND_ADVANCE_WINDOW');
  });

  it('enforces minimum advance notice boundaries in the configured cafe timezone', async () => {
    const settings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      timezone: 'Asia/Kolkata',
      minBookingNoticeMinutes: 60,
    };
    const repo = new ProvisionalReservationRepository({ settings });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => FIXED_NOW_IST_10AM, // 10:00 IST on 2026-12-15
    });

    const availRes = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-15&partySize=2',
    );
    expect(availRes.status).toBe(200);
    const avail = ReservationAvailabilityResponseSchema.parse(availRes.body).data;

    const slot1030 = avail.slots.find((s) => s.slotTime === '10:30');
    const slot1100 = avail.slots.find((s) => s.slotTime === '11:00');
    expect(slot1030?.available).toBe(false);
    expect(slot1030?.unavailableReason).toBe('NOTICE_CUTOFF');
    expect(slot1100?.available).toBe(true);

    // 10:30 (only 30 min notice) fails
    const tooSoonRes = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-notice-too-soon-1',
      reservationDate: '2026-12-15',
      slotTime: '10:30',
      partySize: 2,
      customerName: 'Nisha Rao',
      customerPhone: '9876543210',
    });
    expect(tooSoonRes.status).toBe(400);

    // 11:00 (exact 60 min notice boundary) succeeds
    const boundaryRes = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-notice-boundary-1',
      reservationDate: '2026-12-15',
      slotTime: '11:00',
      partySize: 2,
      customerName: 'Nisha Rao',
      customerPhone: '9876543210',
    });
    expect(boundaryRes.status).toBe(201);
  });

  it('enforces maximum party size on both availability and booking', async () => {
    const settings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      maxPartySize: 6,
    };
    const repo = new ProvisionalReservationRepository({ settings });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => FIXED_NOW_IST_10AM,
    });

    const availOverMax = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-18&partySize=7',
    );
    expect(availOverMax.status).toBe(400);

    const postOverMax = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-max-party-size-01',
      reservationDate: '2026-12-18',
      slotTime: '18:00',
      partySize: 7,
      customerName: 'Group Host',
      customerPhone: '9876543210',
    });
    expect(postOverMax.status).toBe(400);

    const postAtMax = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-max-party-size-02',
      reservationDate: '2026-12-18',
      slotTime: '18:00',
      partySize: 6,
      customerName: 'Group Host',
      customerPhone: '9876543210',
    });
    expect(postAtMax.status).toBe(201);
  });

  it('protects guest phone and special requests, prevents duplicate submissions, and returns 409 with refreshed availability when full', async () => {
    const repo = new ProvisionalReservationRepository({
      settings: PROVISIONAL_PUBLIC_SETTINGS,
      maxCoversPerSlot: 4,
    });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => FIXED_NOW_IST_10AM,
    });

    const bookingPayload = {
      idempotencyKey: 'idem-booking-dup-00001',
      reservationDate: '2026-12-18',
      slotTime: '19:00',
      partySize: 3,
      customerName: 'Ananya Sen',
      customerPhone: '9876543210',
      specialRequests: 'Staff-only birthday cake note',
      status: 'SEATED', // Tampered status must be ignored
    };

    const first = await request(app).post('/api/v1/reservations').send(bookingPayload);
    expect(first.status).toBe(201);
    const firstDto = PublicReservationResponseSchema.parse(first.body).data;
    expect(firstDto.confirmationCode).toMatch(RESERVATION_CONFIRMATION_CODE_REGEX);
    expect(firstDto.status).toBe('CONFIRMED');
    expect(firstDto.trackingToken.length).toBeGreaterThanOrEqual(32);

    // Ensure phone & specialRequests are never exposed publicly
    const firstSerialized = JSON.stringify(first.body);
    expect(firstSerialized).not.toContain('9876543210');
    expect(firstSerialized).not.toContain('birthday cake');
    expect(firstSerialized).not.toContain('customerPhone');
    expect(firstSerialized).not.toContain('specialRequests');

    // Duplicate submission with identical idempotency key returns 200 without consuming extra covers
    const duplicate = await request(app)
      .post('/api/v1/reservations')
      .send(bookingPayload);
    expect(duplicate.status).toBe(200);
    const dupDto = PublicReservationResponseSchema.parse(duplicate.body).data;
    expect(dupDto.confirmationCode).toBe(firstDto.confirmationCode);

    // Conflicting reuse of same idempotencyKey with changed party size fails with 409
    const tamperedDup = await request(app)
      .post('/api/v1/reservations')
      .send({ ...bookingPayload, partySize: 2 });
    expect(tamperedDup.status).toBe(409);

    // Next guest tries partySize 2 at 19:00 (only 1 cover remains out of 4) -> 409 with refreshed availability!
    const conflict = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-booking-conflict-1',
      reservationDate: '2026-12-18',
      slotTime: '19:00',
      partySize: 2,
      customerName: 'Karan Mehta',
      customerPhone: '9876543219',
    });
    expect(conflict.status).toBe(409);
    const conflictErr = ApiErrorResponseSchema.parse(conflict.body).error;
    expect(conflictErr.code).toBe('CONFLICT');

    const conflictDetails = ReservationConflictDetailsSchema.parse(
      conflictErr.details,
    );
    expect(conflictDetails.reason).toBe('INSUFFICIENT_CAPACITY');
    const slot1900 = conflictDetails.availability.slots.find(
      (s) => s.slotTime === '19:00',
    );
    const slot1930 = conflictDetails.availability.slots.find(
      (s) => s.slotTime === '19:30',
    );
    expect(slot1900?.remainingCovers).toBe(1);
    expect(slot1900?.available).toBe(false);
    expect(slot1930?.remainingCovers).toBe(4);
    expect(slot1930?.available).toBe(true);
  });

  it('releases capacity upon cancellation and enforces cancellation cutoff', async () => {
    let currentTime = new Date('2026-12-15T04:30:00.000Z'); // 10:00 IST
    const settings = {
      ...PROVISIONAL_PUBLIC_SETTINGS,
      cancellationCutoffMinutes: 120,
    };
    const repo = new ProvisionalReservationRepository({
      settings,
      maxCoversPerSlot: 4,
    });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => currentTime,
    });

    const createdRes = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-cancel-flow-00001',
      reservationDate: '2026-12-16',
      slotTime: '18:00',
      partySize: 4,
      customerName: 'Divya Iyer',
      customerPhone: '9876543210',
    });
    expect(createdRes.status).toBe(201);
    const created = PublicReservationResponseSchema.parse(createdRes.body).data;

    // Slot is now full for another guest
    const blockedRes = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-cancel-flow-00002',
      reservationDate: '2026-12-16',
      slotTime: '18:00',
      partySize: 2,
      customerName: 'Vikram Singh',
      customerPhone: '9876543211',
    });
    expect(blockedRes.status).toBe(409);

    // Cancel via tracking token -> frees all 4 covers
    const cancelRes = await request(app).post(
      `/api/v1/reservations/track/${created.trackingToken}/cancel`,
    );
    expect(cancelRes.status).toBe(200);
    const cancelled = PublicReservationResponseSchema.parse(cancelRes.body).data;
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.canCancel).toBe(false);

    // Second booking now succeeds in the freed 18:00 slot
    const rebookRes = await request(app).post('/api/v1/reservations').send({
      idempotencyKey: 'idem-cancel-flow-00003',
      reservationDate: '2026-12-16',
      slotTime: '18:00',
      partySize: 4,
      customerName: 'Vikram Singh',
      customerPhone: '9876543211',
    });
    expect(rebookRes.status).toBe(201);
    const rebooked = PublicReservationResponseSchema.parse(rebookRes.body).data;

    // Advance clock to 16:30 IST on 2026-12-16 (90 min before 18:00, inside 120-min cutoff)
    currentTime = new Date('2026-12-16T11:00:00.000Z');
    const trackLate = await request(app).get(
      `/api/v1/reservations/track/${rebooked.trackingToken}`,
    );
    expect(trackLate.status).toBe(200);
    expect(
      PublicReservationResponseSchema.parse(trackLate.body).data.canCancel,
    ).toBe(false);

    const lateCancelRes = await request(app).post(
      `/api/v1/reservations/track/${rebooked.trackingToken}/cancel`,
    );
    expect(lateCancelRes.status).toBe(409);
  });

  it('handles concurrent booking requests without exceeding slot capacity', async () => {
    const repo = new ProvisionalReservationRepository({
      settings: PROVISIONAL_PUBLIC_SETTINGS,
      maxCoversPerSlot: 4,
    });
    const app = createApp(parseEnv({ NODE_ENV: 'test' }), {
      reservationRepository: repo,
      now: () => FIXED_NOW_IST_10AM,
    });

    // 10 simultaneous requests for partySize 2 on a 4-cover slot -> max 2 succeed, 8 get 409
    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        request(app)
          .post('/api/v1/reservations')
          .send({
            idempotencyKey: `idem-concurrent-${String(idx).padStart(4, '0')}`,
            reservationDate: '2026-12-19',
            slotTime: '19:00',
            partySize: 2,
            customerName: `Guest ${String(idx + 1)}`,
            customerPhone: `98765432${String(10 + idx)}`,
          }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);
    expect(successes).toHaveLength(2);
    expect(conflicts).toHaveLength(8);
  });

  it('rate-limits availability, reservation creation, and tracking endpoints', async () => {
    const env = parseEnv({
      NODE_ENV: 'test',
      RESERVATION_AVAILABILITY_RATE_LIMIT_MAX: '2',
      RESERVATION_RATE_LIMIT_MAX: '2',
      TRACKING_RATE_LIMIT_MAX: '2',
    });
    const app = createApp(env, { now: () => FIXED_NOW_IST_10AM });

    expect(
      (
        await request(app).get(
          '/api/v1/reservations/availability?date=2026-12-16&partySize=2',
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app).get(
          '/api/v1/reservations/availability?date=2026-12-16&partySize=2',
        )
      ).status,
    ).toBe(200);
    const availLimited = await request(app).get(
      '/api/v1/reservations/availability?date=2026-12-16&partySize=2',
    );
    expect(availLimited.status).toBe(429);

    const payload = {
      idempotencyKey: 'idem-res-ratelimit-001',
      reservationDate: '2026-12-16',
      slotTime: '18:00',
      partySize: 2,
      customerName: 'Guest',
      customerPhone: '9876543210',
    };
    expect((await request(app).post('/api/v1/reservations').send(payload)).status).toBe(
      201,
    );
    expect((await request(app).post('/api/v1/reservations').send(payload)).status).toBe(
      200,
    );
    expect((await request(app).post('/api/v1/reservations').send(payload)).status).toBe(
      429,
    );

    const token = 'seed-track-res-confirmed-0000000000001';
    expect(
      (await request(app).get(`/api/v1/reservations/track/${token}`)).status,
    ).toBe(200);
    expect(
      (await request(app).get(`/api/v1/reservations/track/${token}`)).status,
    ).toBe(200);
    expect(
      (await request(app).get(`/api/v1/reservations/track/${token}`)).status,
    ).toBe(429);
  });
});
