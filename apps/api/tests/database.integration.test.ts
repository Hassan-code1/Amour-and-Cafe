import { ACTIVE_RESERVATION_STATUSES } from '@cafe/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatabase } from '../prisma/seed.js';
import { loadDotEnvFiles } from '../src/config/env.js';
import { createPrismaClient } from '../src/lib/db.js';
import { parseDateOnlyUtc } from '../src/lib/time.js';

loadDotEnvFiles();

const databaseUrl = process.env.DATABASE_URL;
const hasConfiguredDb =
  Boolean(databaseUrl) &&
  !databaseUrl?.includes('USER:PASSWORD@HOST') &&
  !databaseUrl?.includes('placeholder');

describe.skipIf(!hasConfiguredDb)('PostgreSQL schema, constraints, and seed invariants', () => {
  const prisma = createPrismaClient();

  beforeAll(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('executes seed idempotently without duplicating records', async () => {
    const beforeOrders = await prisma.order.count();
    const beforeItems = await prisma.orderItem.count();
    const beforeMenuItems = await prisma.menuItem.count();
    const beforeHours = await prisma.businessHours.count();
    const beforeReservations = await prisma.reservation.count();

    await seedDatabase(prisma);

    expect(await prisma.order.count()).toBe(beforeOrders);
    expect(await prisma.orderItem.count()).toBe(beforeItems);
    expect(await prisma.menuItem.count()).toBe(beforeMenuItems);
    expect(await prisma.businessHours.count()).toBe(beforeHours);
    expect(await prisma.reservation.count()).toBe(beforeReservations);
    expect(beforeHours).toBe(7);
  });

  it('enforces SQL CHECK constraints on money, quantities, options, party size, and singleton settings', async () => {
    const category = await prisma.menuCategory.findFirstOrThrow();

    await expect(
      prisma.menuItem.create({
        data: {
          categoryId: category.id,
          name: 'Invalid Negative Price',
          slug: 'invalid-negative-price-test',
          description: 'Should fail CHECK constraint',
          basePricePaise: -1,
        },
      }),
    ).rejects.toThrow();

    const validItem = await prisma.menuItem.findFirstOrThrow({
      where: { isArchived: false },
    });

    await expect(
      prisma.menuOptionGroup.create({
        data: {
          menuItemId: validItem.id,
          name: 'Invalid Range Group',
          minSelect: 2,
          maxSelect: 1,
        },
      }),
    ).rejects.toThrow();

    const order = await prisma.order.findFirstOrThrow();

    await expect(
      prisma.orderItem.create({
        data: {
          orderId: order.id,
          menuItemId: validItem.id,
          itemNameSnapshot: validItem.name,
          unitBasePricePaise: validItem.basePricePaise,
          selectedOptionsSnapshot: [],
          quantity: 0,
          lineTotalPaise: 0,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.reservation.create({
        data: {
          confirmationCode: 'RES-BADQTY',
          trackingToken: 'bad-qty-token-000000000000000000',
          reservationDate: parseDateOnlyUtc('2026-12-25'),
          slotTime: '19:00',
          durationMinutes: 90,
          partySize: 0,
          customerName: 'Invalid Party',
          customerPhone: '+910000000099',
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.cafeSettings.create({
        data: {
          id: 2,
          cafeName: 'Second Row',
          tagline: 'Invalid',
          storyCopy: 'Invalid',
          address: 'Invalid',
          phone: '+910000000099',
          email: 'invalid@example.test',
        },
      }),
    ).rejects.toThrow();
  });

  it('preserves OrderItem snapshots when a MenuItem is archived or deleted', async () => {
    const category = await prisma.menuCategory.findFirstOrThrow();
    const tempItem = await prisma.menuItem.create({
      data: {
        categoryId: category.id,
        name: 'Snapshot Test Roast',
        slug: `snapshot-test-roast-${String(Date.now())}`,
        description: 'Temporary item for snapshot test',
        basePricePaise: 29500,
      },
    });

    const tempOrder = await prisma.order.create({
      data: {
        orderNumber: `ORD-TEST-${String(Date.now())}`,
        trackingToken: `track-test-${String(Date.now())}-000000000000`,
        fulfilmentType: 'PICKUP',
        customerName: 'Snapshot Test Guest',
        customerPhone: '+910000000088',
        subtotalPaise: 29500,
        taxPaise: 0,
        totalPaise: 29500,
        items: {
          create: {
            menuItemId: tempItem.id,
            itemNameSnapshot: 'Snapshot Test Roast',
            unitBasePricePaise: 29500,
            selectedOptionsSnapshot: [
              { groupName: 'Roast', optionName: 'Medium', priceDeltaPaise: 0 },
            ],
            quantity: 1,
            lineTotalPaise: 29500,
          },
        },
      },
      include: { items: true },
    });

    const orderItemId = tempOrder.items[0]?.id;
    expect(orderItemId).toBeDefined();

    // Soft-archive and price-edit the MenuItem, then hard-delete it
    await prisma.menuItem.update({
      where: { id: tempItem.id },
      data: { isArchived: true, basePricePaise: 99900 },
    });
    await prisma.menuItem.delete({ where: { id: tempItem.id } });

    const persistedItem = await prisma.orderItem.findUniqueOrThrow({
      where: { id: orderItemId },
    });
    expect(persistedItem.menuItemId).toBeNull();
    expect(persistedItem.itemNameSnapshot).toBe('Snapshot Test Roast');
    expect(persistedItem.unitBasePricePaise).toBe(29500);
    expect(persistedItem.lineTotalPaise).toBe(29500);

    await prisma.order.delete({ where: { id: tempOrder.id } });
  });

  it('counts only active reservation statuses (CONFIRMED, SEATED) toward slot capacity', async () => {
    const sampleDate = parseDateOnlyUtc('2026-12-20');
    const aggregate = await prisma.reservation.aggregate({
      where: {
        reservationDate: sampleDate,
        slotTime: '18:00',
        status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      },
      _sum: { partySize: true },
    });

    // Seed inserts CONFIRMED (4), SEATED (2), and CANCELLED (6) -> active sum = 6
    expect(aggregate._sum.partySize).toBe(6);
  });
});
