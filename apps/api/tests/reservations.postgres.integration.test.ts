import {
  ACTIVE_RESERVATION_STATUSES,
  PublicReservationResponseSchema,
  ReservationAvailabilityResponseSchema,
  ReservationConflictDetailsSchema,
} from '@cafe/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatabase } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { loadDotEnvFiles, parseEnv } from '../src/config/env.js';
import { createPrismaClient } from '../src/lib/db.js';
import { parseDateOnlyUtc } from '../src/lib/time.js';
import { PrismaReservationRepository } from '../src/modules/reservations/repository.js';

loadDotEnvFiles();

const databaseUrl = process.env.DATABASE_URL;
const hasConfiguredDb =
  Boolean(databaseUrl) &&
  !databaseUrl?.includes('USER:PASSWORD@HOST') &&
  !databaseUrl?.includes('placeholder');

// 2026-12-15 10:00 IST (04:30 UTC)
const FIXED_NOW = new Date('2026-12-15T04:30:00.000Z');

describe.skipIf(!hasConfiguredDb)(
  'PostgreSQL reservation concurrency & transactional capacity guard',
  () => {
    const prisma = createPrismaClient();
    const testDate = '2026-12-22';
    const testDateUtc = parseDateOnlyUtc(testDate);
    let originalMaxCoversPerSlot = 24;

    beforeAll(async () => {
      await seedDatabase(prisma);
      const settings = await prisma.cafeSettings.findUniqueOrThrow({
        where: { id: 1 },
      });
      originalMaxCoversPerSlot = settings.maxCoversPerSlot;
      await prisma.reservation.deleteMany({
        where: { reservationDate: testDateUtc },
      });
    });

    afterAll(async () => {
      await prisma.reservation.deleteMany({
        where: { reservationDate: testDateUtc },
      });
      await prisma.cafeSettings.update({
        where: { id: 1 },
        data: { maxCoversPerSlot: originalMaxCoversPerSlot },
      });
      await prisma.$disconnect();
    });

    it('serializes simultaneous booking requests with pg_advisory_xact_lock so capacity cannot be exceeded', async () => {
      // Configure slot capacity to 4 covers and test 10 concurrent partySize=2 bookings
      await prisma.cafeSettings.update({
        where: { id: 1 },
        data: { maxCoversPerSlot: 4 },
      });

      const app = createApp(
        parseEnv({
          NODE_ENV: 'test',
          DATABASE_URL: process.env.DATABASE_URL,
          RESERVATION_RATE_LIMIT_MAX: '100',
        }),
        {
          reservationRepository: new PrismaReservationRepository(prisma),
          now: () => FIXED_NOW,
        },
      );

      const requests = Array.from({ length: 10 }, (_, idx) =>
        request(app)
          .post('/api/v1/reservations')
          .send({
            idempotencyKey: `pg-concurrency-${String(Date.now())}-${String(idx).padStart(2, '0')}`,
            reservationDate: testDate,
            slotTime: '19:00',
            partySize: 2,
            customerName: `Concurrent Guest ${String(idx + 1)}`,
            customerPhone: `98765400${String(10 + idx)}`,
          }),
      );

      const responses = await Promise.all(requests);
      const createdResponses = responses.filter((res) => res.status === 201);
      const conflictResponses = responses.filter((res) => res.status === 409);

      expect(createdResponses).toHaveLength(2);
      expect(conflictResponses).toHaveLength(8);

      // Verify exact DB state: active covers strictly <= 4 (exactly 4)
      const aggregate = await prisma.reservation.aggregate({
        where: {
          reservationDate: testDateUtc,
          slotTime: '19:00',
          status: { in: [...ACTIVE_RESERVATION_STATUSES] },
        },
        _sum: { partySize: true },
        _count: { id: true },
      });

      expect(aggregate._count.id).toBe(2);
      expect(aggregate._sum.partySize).toBe(4);

      // Verify 409 conflict payload includes refreshed availability with 0 remaining covers on 19:00
      const firstConflictBody = conflictResponses[0]?.body as {
        error?: { details?: unknown };
      };
      const conflictDetails = ReservationConflictDetailsSchema.parse(
        firstConflictBody.error?.details,
      );
      const slot1900 = conflictDetails.availability.slots.find(
        (slot) => slot.slotTime === '19:00',
      );
      expect(slot1900?.remainingCovers).toBe(0);
      expect(slot1900?.available).toBe(false);

      // Cancel one of the 2 confirmed reservations and verify capacity releases to 2 seats
      const firstCreated = PublicReservationResponseSchema.parse(
        createdResponses[0]?.body,
      ).data;
      const cancelRes = await request(app).post(
        `/api/v1/reservations/track/${firstCreated.trackingToken}/cancel`,
      );
      expect(cancelRes.status).toBe(200);
      expect(
        PublicReservationResponseSchema.parse(cancelRes.body).data.status,
      ).toBe('CANCELLED');

      const availAfterCancel = await request(app).get(
        `/api/v1/reservations/availability?date=${testDate}&partySize=2`,
      );
      expect(availAfterCancel.status).toBe(200);
      const refreshedSlot = ReservationAvailabilityResponseSchema.parse(
        availAfterCancel.body,
      ).data.slots.find((slot) => slot.slotTime === '19:00');
      expect(refreshedSlot?.remainingCovers).toBe(2);
      expect(refreshedSlot?.available).toBe(true);
    });
  },
);
