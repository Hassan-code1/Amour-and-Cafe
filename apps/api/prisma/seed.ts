import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE, type SelectedOptionSnapshot } from '@cafe/shared';
import type { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { fileURLToPath } from 'node:url';
import { loadDotEnvFiles, parseEnv, requireDatabaseUrl } from '../src/config/env.js';
import { createPrismaClient } from '../src/lib/db.js';
import {
  calculateOrderLineTotalPaise,
  calculateOrderTotalsPaise,
} from '../src/lib/money.js';
import { parseDateOnlyUtc } from '../src/lib/time.js';

// Deterministic UUIDs make child-record upserts strictly idempotent on repeated seed runs.
const SEED_IDS = {
  ownerUser: '00000000-0000-4000-8000-000000000101',
  staffUser: '00000000-0000-4000-8000-000000000102',
  catEspresso: '00000000-0000-4000-8000-000000000201',
  catColdTea: '00000000-0000-4000-8000-000000000202',
  catBakery: '00000000-0000-4000-8000-000000000203',
  itemLatte: '00000000-0000-4000-8000-000000000301',
  itemPourOver: '00000000-0000-4000-8000-000000000302',
  itemColdBrew: '00000000-0000-4000-8000-000000000303',
  itemCroissant: '00000000-0000-4000-8000-000000000304',
  itemArchivedSeasonal: '00000000-0000-4000-8000-000000000305',
  itemEspressoTonic: '00000000-0000-4000-8000-000000000306',
  itemMushroomCroissant: '00000000-0000-4000-8000-000000000307',
  itemAvocadoToast: '00000000-0000-4000-8000-000000000308',
  itemBasqueCheesecake: '00000000-0000-4000-8000-000000000309',
  itemSaffronTresLeches: '00000000-0000-4000-8000-000000000310',
  groupLatteMilk: '00000000-0000-4000-8000-000000000401',
  groupLatteSize: '00000000-0000-4000-8000-000000000402',
  groupLatteAdditions: '00000000-0000-4000-8000-000000000403',
  groupCroissantServing: '00000000-0000-4000-8000-000000000404',
  optWholeMilk: '00000000-0000-4000-8000-000000000501',
  optOatMilk: '00000000-0000-4000-8000-000000000502',
  optRegularSize: '00000000-0000-4000-8000-000000000503',
  optLargeSize: '00000000-0000-4000-8000-000000000504',
  optExtraShot: '00000000-0000-4000-8000-000000000505',
  optJaggerySyrup: '00000000-0000-4000-8000-000000000506',
  optCardamomFoam: '00000000-0000-4000-8000-000000000507',
  optWarmCroissant: '00000000-0000-4000-8000-000000000508',
  optCulturedButter: '00000000-0000-4000-8000-000000000509',
  orderPickup: '00000000-0000-4000-8000-000000000601',
  orderDineIn: '00000000-0000-4000-8000-000000000602',
  orderItemPickup1: '00000000-0000-4000-8000-000000000701',
  orderItemDineIn1: '00000000-0000-4000-8000-000000000702',
  paymentPickup: '00000000-0000-4000-8000-000000000801',
  paymentDineIn: '00000000-0000-4000-8000-000000000802',
  resConfirmed: '00000000-0000-4000-8000-000000000901',
  resSeated: '00000000-0000-4000-8000-000000000902',
  resCancelled: '00000000-0000-4000-8000-000000000903',
  auditSeedInit: '00000000-0000-4000-8000-000000001001',
} as const;

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.SEED_OWNER_PASSWORD || !process.env.SEED_STAFF_PASSWORD)
  ) {
    throw new Error(
      'Refusing to seed production with default development passwords.',
    );
  }

  const ownerPassword =
    process.env.SEED_OWNER_PASSWORD ?? 'DevOwnerPass!2026';
  const staffPassword =
    process.env.SEED_STAFF_PASSWORD ?? 'DevStaffPass!2026';

  const [ownerPasswordHash, staffPasswordHash] = await Promise.all([
    argon2.hash(ownerPassword, { type: argon2.argon2id }),
    argon2.hash(staffPassword, { type: argon2.argon2id }),
  ]);

  await prisma.$transaction(async (tx) => {
    await tx.adminUser.upsert({
      where: { email: 'owner@example.test' },
      update: {
        name: '[PLACEHOLDER] Synthetic Owner',
        role: 'OWNER',
        isActive: true,
      },
      create: {
        id: SEED_IDS.ownerUser,
        name: '[PLACEHOLDER] Synthetic Owner',
        email: 'owner@example.test',
        passwordHash: ownerPasswordHash,
        role: 'OWNER',
        isActive: true,
      },
    });

    await tx.adminUser.upsert({
      where: { email: 'staff@example.test' },
      update: {
        name: '[PLACEHOLDER] Synthetic Staff',
        role: 'STAFF',
        isActive: true,
      },
      create: {
        id: SEED_IDS.staffUser,
        name: '[PLACEHOLDER] Synthetic Staff',
        email: 'staff@example.test',
        passwordHash: staffPasswordHash,
        role: 'STAFF',
        isActive: true,
      },
    });

    await tx.cafeSettings.upsert({
      where: { id: 1 },
      update: {
        cafeName: 'Amour and Cafe',
        tagline: 'Slow mornings, thoughtful coffee, and warm table company.',
        storyCopy:
          'A sunlit neighbourhood coffee house at the IIIT Kota campus in Ranpur—shaped for unhurried espresso, comforting plates, and conversations that linger.',
        address:
          'IIIT Kota Campus, SPL-269, RIICO Industrial Area, Kuber Extension, Ranpur, Kota, Rajasthan 325003',
        phone: '+91 6375019785',
        email: 'hello@amourandcafe.in',
        mapUrl:
          'https://www.google.com/maps/search/?api=1&query=25.049804,75.832979',
        timezone: DEFAULT_TIMEZONE,
        currency: DEFAULT_CURRENCY,
        taxRateBps: 500,
        pricesIncludeTax: true,
      },
      create: {
        id: 1,
        cafeName: 'Amour and Cafe',
        tagline: 'Slow mornings, thoughtful coffee, and warm table company.',
        storyCopy:
          'A sunlit neighbourhood coffee house at the IIIT Kota campus in Ranpur—shaped for unhurried espresso, comforting plates, and conversations that linger.',
        address:
          'IIIT Kota Campus, SPL-269, RIICO Industrial Area, Kuber Extension, Ranpur, Kota, Rajasthan 325003',
        phone: '+91 6375019785',
        email: 'hello@amourandcafe.in',
        mapUrl:
          'https://www.google.com/maps/search/?api=1&query=25.049804,75.832979',
        timezone: DEFAULT_TIMEZONE,
        currency: DEFAULT_CURRENCY,
        taxRateBps: 500,
        pricesIncludeTax: true,
        pickupEnabled: true,
        dineInEnabled: true,
        pickupLeadTimeMinutes: 20,
        slotIntervalMinutes: 30,
        slotDurationMinutes: 90,
        maxCoversPerSlot: 24,
        maxPartySize: 8,
        bookingAdvanceDays: 14,
        minBookingNoticeMinutes: 60,
        cancellationCutoffMinutes: 120,
      },
    });

    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek += 1) {
      await tx.businessHours.upsert({
        where: { dayOfWeek },
        update: {
          isOpen: true,
          openTime: '08:00',
          closeTime: '22:00',
        },
        create: {
          dayOfWeek,
          isOpen: true,
          openTime: '08:00',
          closeTime: '22:00',
        },
      });
    }

    const sampleBlackoutDate = parseDateOnlyUtc('2027-01-26');
    await tx.blackoutDate.upsert({
      where: { date: sampleBlackoutDate },
      update: {
        reason: '[PLACEHOLDER] Synthetic holiday blackout date',
        ordersBlocked: true,
        reservationsBlocked: true,
      },
      create: {
        date: sampleBlackoutDate,
        reason: '[PLACEHOLDER] Synthetic holiday blackout date',
        ordersBlocked: true,
        reservationsBlocked: true,
      },
    });

    const categories = [
      {
        id: SEED_IDS.catEspresso,
        name: 'Coffee & Espresso',
        slug: 'placeholder-coffee-espresso',
        description:
          'Espresso pulled to order with textured milk, alongside hand-brewed filter coffee.',
        sortOrder: 1,
      },
      {
        id: SEED_IDS.catColdTea,
        name: 'Cold Brews & Tea',
        slug: 'placeholder-cold-brews-tea',
        description:
          'Slow-steeped chilled coffees and steeped leaves made for Kota afternoons.',
        sortOrder: 2,
      },
      {
        id: SEED_IDS.catBakery,
        name: 'Bakery & Plates',
        slug: 'placeholder-bakery-plates',
        description:
          'Flaky laminated pastries and warm counter bakes to pair with your cup.',
        sortOrder: 3,
      },
    ];

    for (const cat of categories) {
      await tx.menuCategory.upsert({
        where: { slug: cat.slug },
        update: {
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
          isActive: true,
        },
        create: {
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          sortOrder: cat.sortOrder,
          isActive: true,
        },
      });
    }

    const items = [
      {
        id: SEED_IDS.itemLatte,
        categoryId: SEED_IDS.catEspresso,
        name: 'House Latte',
        slug: 'placeholder-house-latte',
        description:
          'Double shot of house espresso folded into velvety steamed milk—balanced, comforting, and served in warm stoneware.',
        basePricePaise: 24000,
        dietaryTags: ['vegetarian'],
        allergens: ['milk'],
        prepTimeMinutes: 5,
        isAvailable: true,
        isFeatured: true,
        isArchived: false,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.itemPourOver,
        categoryId: SEED_IDS.catEspresso,
        name: 'Single-Origin Pour Over',
        slug: 'placeholder-pour-over',
        description:
          'Clean, aromatic hand-brewed filter coffee poured slowly to highlight clarity and bright, lingering notes.',
        basePricePaise: 26000,
        dietaryTags: ['vegan'],
        allergens: [],
        prepTimeMinutes: 7,
        isAvailable: true,
        isFeatured: true,
        isArchived: false,
        sortOrder: 2,
      },
      {
        id: SEED_IDS.itemColdBrew,
        categoryId: SEED_IDS.catColdTea,
        name: 'Cold Brew Reserve',
        slug: 'placeholder-cold-brew',
        description:
          'Slow-steeped chilled black coffee with a smooth cocoa finish and gentle sweetness over ice.',
        basePricePaise: 22000,
        dietaryTags: ['vegan'],
        allergens: [],
        prepTimeMinutes: 2,
        isAvailable: false,
        isFeatured: false,
        isArchived: false,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.itemCroissant,
        categoryId: SEED_IDS.catBakery,
        name: 'Butter Croissant',
        slug: 'placeholder-butter-croissant',
        description:
          'Golden, crisp-layered laminated pastry with a tender honeycomb crumb—warmed to order for morning coffee.',
        basePricePaise: 18000,
        dietaryTags: ['vegetarian'],
        allergens: ['gluten', 'milk'],
        prepTimeMinutes: 3,
        isAvailable: true,
        isFeatured: true,
        isArchived: false,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.itemArchivedSeasonal,
        categoryId: SEED_IDS.catBakery,
        name: '[PLACEHOLDER] Archived Seasonal Tart',
        slug: 'placeholder-archived-tart',
        description: 'Archived synthetic menu item retained for snapshot tests.',
        basePricePaise: 32000,
        dietaryTags: ['vegetarian'],
        allergens: ['gluten', 'milk', 'nuts'],
        prepTimeMinutes: 4,
        isAvailable: false,
        isFeatured: false,
        isArchived: true,
        sortOrder: 99,
      },
      {
        id: SEED_IDS.itemEspressoTonic,
        categoryId: SEED_IDS.catColdTea,
        name: 'Iced Espresso Tonic',
        slug: 'placeholder-espresso-tonic',
        description:
          'Double shot of house espresso pulled over chilled tonic water and ice, finished with dehydrated blood orange and a sprig of fresh rosemary.',
        basePricePaise: 24000,
        dietaryTags: ['vegan'],
        allergens: [],
        prepTimeMinutes: 4,
        isAvailable: true,
        isFeatured: true,
        isArchived: false,
        sortOrder: 2,
      },
      {
        id: SEED_IDS.itemMushroomCroissant,
        categoryId: SEED_IDS.catBakery,
        name: 'Mushroom & Cheese Croissant',
        slug: 'placeholder-mushroom-cheese-croissant',
        description:
          'Flaky butter croissant filled with garlic-sautéed mushrooms, melted cheddar and mozzarella, and fresh thyme—pressed warm to order.',
        basePricePaise: 28000,
        dietaryTags: ['vegetarian'],
        allergens: ['gluten', 'milk'],
        prepTimeMinutes: 8,
        isAvailable: true,
        isFeatured: false,
        isArchived: false,
        sortOrder: 2,
      },
      {
        id: SEED_IDS.itemAvocadoToast,
        categoryId: SEED_IDS.catBakery,
        name: 'Avocado Sourdough Toast',
        slug: 'placeholder-avocado-sourdough-toast',
        description:
          'Thick-cut country sourdough topped with smashed avocado, crumbled feta, toasted seed dukkah, pickled red onions, microgreens, and cold-pressed olive oil.',
        basePricePaise: 36000,
        dietaryTags: ['vegetarian'],
        allergens: ['gluten', 'milk', 'sesame'],
        prepTimeMinutes: 10,
        isAvailable: true,
        isFeatured: true,
        isArchived: false,
        sortOrder: 3,
      },
      {
        id: SEED_IDS.itemBasqueCheesecake,
        categoryId: SEED_IDS.catBakery,
        name: 'Burnt Basque Cheesecake',
        slug: 'placeholder-basque-cheesecake',
        description:
          'Crustless Spanish-style cheesecake baked at high heat for a deeply caramelized top and custard-soft vanilla centre, served with house berry compote.',
        basePricePaise: 32000,
        dietaryTags: ['vegetarian'],
        allergens: ['milk', 'eggs'],
        prepTimeMinutes: 4,
        isAvailable: true,
        isFeatured: true,
        isArchived: false,
        sortOrder: 4,
      },
      {
        id: SEED_IDS.itemSaffronTresLeches,
        categoryId: SEED_IDS.catBakery,
        name: 'Saffron Pistachio Tres Leches',
        slug: 'placeholder-saffron-tres-leches',
        description:
          'Tender sponge cake soaked in saffron-infused three-milk blend, finished with lightly whipped cream, crushed pistachios, saffron strands, and dried rose petals.',
        basePricePaise: 29000,
        dietaryTags: ['vegetarian'],
        allergens: ['gluten', 'milk', 'eggs', 'nuts'],
        prepTimeMinutes: 4,
        isAvailable: true,
        isFeatured: false,
        isArchived: false,
        sortOrder: 5,
      },
    ];

    for (const item of items) {
      await tx.menuItem.upsert({
        where: { slug: item.slug },
        update: {
          categoryId: item.categoryId,
          name: item.name,
          description: item.description,
          basePricePaise: item.basePricePaise,
          dietaryTags: item.dietaryTags,
          allergens: item.allergens,
          prepTimeMinutes: item.prepTimeMinutes,
          isAvailable: item.isAvailable,
          isFeatured: item.isFeatured,
          isArchived: item.isArchived,
          sortOrder: item.sortOrder,
        },
        create: item,
      });
    }

    await tx.menuOptionGroup.upsert({
      where: { id: SEED_IDS.groupLatteMilk },
      update: {
        menuItemId: SEED_IDS.itemLatte,
        name: 'Milk Choice',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        sortOrder: 1,
      },
      create: {
        id: SEED_IDS.groupLatteMilk,
        menuItemId: SEED_IDS.itemLatte,
        name: 'Milk Choice',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        sortOrder: 1,
      },
    });

    await tx.menuOptionGroup.upsert({
      where: { id: SEED_IDS.groupLatteSize },
      update: {
        menuItemId: SEED_IDS.itemLatte,
        name: 'Cup Size',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        sortOrder: 2,
      },
      create: {
        id: SEED_IDS.groupLatteSize,
        menuItemId: SEED_IDS.itemLatte,
        name: 'Cup Size',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        sortOrder: 2,
      },
    });

    await tx.menuOptionGroup.upsert({
      where: { id: SEED_IDS.groupLatteAdditions },
      update: {
        menuItemId: SEED_IDS.itemLatte,
        name: 'Optional Additions',
        isRequired: false,
        minSelect: 0,
        maxSelect: 2,
        sortOrder: 3,
      },
      create: {
        id: SEED_IDS.groupLatteAdditions,
        menuItemId: SEED_IDS.itemLatte,
        name: 'Optional Additions',
        isRequired: false,
        minSelect: 0,
        maxSelect: 2,
        sortOrder: 3,
      },
    });

    await tx.menuOptionGroup.upsert({
      where: { id: SEED_IDS.groupCroissantServing },
      update: {
        menuItemId: SEED_IDS.itemCroissant,
        name: 'Serving Preference',
        isRequired: false,
        minSelect: 0,
        maxSelect: 1,
        sortOrder: 1,
      },
      create: {
        id: SEED_IDS.groupCroissantServing,
        menuItemId: SEED_IDS.itemCroissant,
        name: 'Serving Preference',
        isRequired: false,
        minSelect: 0,
        maxSelect: 1,
        sortOrder: 1,
      },
    });

    const options = [
      {
        id: SEED_IDS.optWholeMilk,
        optionGroupId: SEED_IDS.groupLatteMilk,
        name: 'Whole Milk',
        priceDeltaPaise: 0,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.optOatMilk,
        optionGroupId: SEED_IDS.groupLatteMilk,
        name: 'Oat Milk',
        priceDeltaPaise: 4500,
        isAvailable: true,
        sortOrder: 2,
      },
      {
        id: SEED_IDS.optRegularSize,
        optionGroupId: SEED_IDS.groupLatteSize,
        name: 'Regular (240 ml)',
        priceDeltaPaise: 0,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.optLargeSize,
        optionGroupId: SEED_IDS.groupLatteSize,
        name: 'Large (360 ml)',
        priceDeltaPaise: 5000,
        isAvailable: true,
        sortOrder: 2,
      },
      {
        id: SEED_IDS.optExtraShot,
        optionGroupId: SEED_IDS.groupLatteAdditions,
        name: 'Extra Espresso Shot',
        priceDeltaPaise: 6000,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.optJaggerySyrup,
        optionGroupId: SEED_IDS.groupLatteAdditions,
        name: 'House Jaggery Syrup',
        priceDeltaPaise: 3500,
        isAvailable: true,
        sortOrder: 2,
      },
      {
        id: SEED_IDS.optCardamomFoam,
        optionGroupId: SEED_IDS.groupLatteAdditions,
        name: 'Seasonal Cardamom Foam',
        priceDeltaPaise: 4000,
        isAvailable: false,
        sortOrder: 3,
      },
      {
        id: SEED_IDS.optWarmCroissant,
        optionGroupId: SEED_IDS.groupCroissantServing,
        name: 'Warm in Oven',
        priceDeltaPaise: 0,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        id: SEED_IDS.optCulturedButter,
        optionGroupId: SEED_IDS.groupCroissantServing,
        name: 'Cultured Butter & Preserve',
        priceDeltaPaise: 4500,
        isAvailable: true,
        sortOrder: 2,
      },
    ];

    for (const opt of options) {
      await tx.menuOption.upsert({
        where: { id: opt.id },
        update: {
          optionGroupId: opt.optionGroupId,
          name: opt.name,
          priceDeltaPaise: opt.priceDeltaPaise,
          isAvailable: opt.isAvailable,
          sortOrder: opt.sortOrder,
        },
        create: opt,
      });
    }

    const pickupOptions: SelectedOptionSnapshot[] = [
      { groupName: 'Milk Choice', optionName: 'Oat Milk', priceDeltaPaise: 4500 },
      { groupName: 'Cup Size', optionName: 'Regular (240 ml)', priceDeltaPaise: 0 },
    ];
    const pickupLineTotal = calculateOrderLineTotalPaise(24000, [4500, 0], 2);
    const pickupTotals = calculateOrderTotalsPaise({
      lineTotalsPaise: [pickupLineTotal],
      taxRateBps: 500,
      pricesIncludeTax: true,
    });

    await tx.order.upsert({
      where: { orderNumber: 'ORD-20261214-0001' },
      update: {
        status: 'PREPARING',
        paymentMethod: 'PAY_AT_COUNTER',
        paymentStatus: 'UNPAID',
        subtotalPaise: pickupTotals.subtotalPaise,
        taxPaise: pickupTotals.taxPaise,
        totalPaise: pickupTotals.totalPaise,
      },
      create: {
        id: SEED_IDS.orderPickup,
        orderNumber: 'ORD-20261214-0001',
        trackingToken: 'seed-track-order-pickup-00000000000001',
        fulfilmentType: 'PICKUP',
        tableLabel: null,
        customerName: 'Synthetic Guest One',
        customerPhone: '+910000000001',
        notes: 'Synthetic pickup order',
        status: 'PREPARING',
        paymentMethod: 'PAY_AT_COUNTER',
        paymentStatus: 'UNPAID',
        subtotalPaise: pickupTotals.subtotalPaise,
        taxPaise: pickupTotals.taxPaise,
        totalPaise: pickupTotals.totalPaise,
      },
    });

    await tx.orderItem.upsert({
      where: { id: SEED_IDS.orderItemPickup1 },
      update: {
        orderId: SEED_IDS.orderPickup,
        menuItemId: SEED_IDS.itemLatte,
        itemNameSnapshot: '[PLACEHOLDER] House Latte',
        unitBasePricePaise: 24000,
        selectedOptionsSnapshot: pickupOptions,
        quantity: 2,
        lineTotalPaise: pickupLineTotal,
      },
      create: {
        id: SEED_IDS.orderItemPickup1,
        orderId: SEED_IDS.orderPickup,
        menuItemId: SEED_IDS.itemLatte,
        itemNameSnapshot: '[PLACEHOLDER] House Latte',
        unitBasePricePaise: 24000,
        selectedOptionsSnapshot: pickupOptions,
        quantity: 2,
        lineTotalPaise: pickupLineTotal,
      },
    });

    await tx.payment.upsert({
      where: { id: SEED_IDS.paymentPickup },
      update: {
        orderId: SEED_IDS.orderPickup,
        amountPaise: pickupTotals.totalPaise,
      },
      create: {
        id: SEED_IDS.paymentPickup,
        orderId: SEED_IDS.orderPickup,
        provider: 'COUNTER',
        amountPaise: pickupTotals.totalPaise,
        currency: DEFAULT_CURRENCY,
        status: 'PENDING',
      },
    });

    const dineInLineTotal = calculateOrderLineTotalPaise(18000, [], 1);
    const dineInTotals = calculateOrderTotalsPaise({
      lineTotalsPaise: [dineInLineTotal],
      taxRateBps: 500,
      pricesIncludeTax: true,
    });

    await tx.order.upsert({
      where: { orderNumber: 'ORD-20261214-0002' },
      update: {
        status: 'COMPLETED',
        paymentMethod: 'PAY_AT_COUNTER',
        paymentStatus: 'PAID',
        subtotalPaise: dineInTotals.subtotalPaise,
        taxPaise: dineInTotals.taxPaise,
        totalPaise: dineInTotals.totalPaise,
      },
      create: {
        id: SEED_IDS.orderDineIn,
        orderNumber: 'ORD-20261214-0002',
        trackingToken: 'seed-track-order-dinein-00000000000002',
        fulfilmentType: 'DINE_IN',
        tableLabel: 'T2',
        customerName: 'Synthetic Guest Two',
        customerPhone: '+910000000002',
        notes: 'Synthetic dine-in order',
        status: 'COMPLETED',
        paymentMethod: 'PAY_AT_COUNTER',
        paymentStatus: 'PAID',
        subtotalPaise: dineInTotals.subtotalPaise,
        taxPaise: dineInTotals.taxPaise,
        totalPaise: dineInTotals.totalPaise,
      },
    });

    await tx.orderItem.upsert({
      where: { id: SEED_IDS.orderItemDineIn1 },
      update: {
        orderId: SEED_IDS.orderDineIn,
        menuItemId: SEED_IDS.itemCroissant,
        itemNameSnapshot: '[PLACEHOLDER] Butter Croissant',
        unitBasePricePaise: 18000,
        selectedOptionsSnapshot: [],
        quantity: 1,
        lineTotalPaise: dineInLineTotal,
      },
      create: {
        id: SEED_IDS.orderItemDineIn1,
        orderId: SEED_IDS.orderDineIn,
        menuItemId: SEED_IDS.itemCroissant,
        itemNameSnapshot: '[PLACEHOLDER] Butter Croissant',
        unitBasePricePaise: 18000,
        selectedOptionsSnapshot: [],
        quantity: 1,
        lineTotalPaise: dineInLineTotal,
      },
    });

    await tx.payment.upsert({
      where: { id: SEED_IDS.paymentDineIn },
      update: {
        orderId: SEED_IDS.orderDineIn,
        amountPaise: dineInTotals.totalPaise,
        status: 'CAPTURED',
      },
      create: {
        id: SEED_IDS.paymentDineIn,
        orderId: SEED_IDS.orderDineIn,
        provider: 'COUNTER',
        amountPaise: dineInTotals.totalPaise,
        currency: DEFAULT_CURRENCY,
        status: 'CAPTURED',
        verifiedAt: new Date('2026-12-14T10:00:00.000Z'),
      },
    });

    const sampleResDate = parseDateOnlyUtc('2026-12-20');
    const reservations = [
      {
        id: SEED_IDS.resConfirmed,
        confirmationCode: 'RES-DEV001',
        trackingToken: 'seed-track-res-confirmed-0000000000001',
        reservationDate: sampleResDate,
        slotTime: '18:00',
        durationMinutes: 90,
        partySize: 4,
        customerName: 'Synthetic Guest Three',
        customerPhone: '+910000000003',
        specialRequests: 'Window table if available',
        status: 'CONFIRMED' as const,
        cancelledAt: null,
      },
      {
        id: SEED_IDS.resSeated,
        confirmationCode: 'RES-DEV002',
        trackingToken: 'seed-track-res-seated-0000000000000002',
        reservationDate: sampleResDate,
        slotTime: '18:00',
        durationMinutes: 90,
        partySize: 2,
        customerName: 'Synthetic Guest Four',
        customerPhone: '+910000000004',
        specialRequests: null,
        status: 'SEATED' as const,
        cancelledAt: null,
      },
      {
        id: SEED_IDS.resCancelled,
        confirmationCode: 'RES-DEV003',
        trackingToken: 'seed-track-res-cancelled-0000000000003',
        reservationDate: sampleResDate,
        slotTime: '18:00',
        durationMinutes: 90,
        partySize: 6,
        customerName: 'Synthetic Guest Five',
        customerPhone: '+910000000005',
        specialRequests: null,
        status: 'CANCELLED' as const,
        cancelledAt: new Date('2026-12-14T12:00:00.000Z'),
      },
    ];

    for (const res of reservations) {
      await tx.reservation.upsert({
        where: { confirmationCode: res.confirmationCode },
        update: {
          reservationDate: res.reservationDate,
          slotTime: res.slotTime,
          durationMinutes: res.durationMinutes,
          partySize: res.partySize,
          status: res.status,
          cancelledAt: res.cancelledAt,
        },
        create: res,
      });
    }

    await tx.auditLog.upsert({
      where: { id: SEED_IDS.auditSeedInit },
      update: {
        actorUserId: SEED_IDS.ownerUser,
        action: 'SEED_INITIALIZED',
        targetType: 'CafeSettings',
        targetId: '1',
        metadata: { synthetic: true, environment: process.env.NODE_ENV ?? 'development' },
      },
      create: {
        id: SEED_IDS.auditSeedInit,
        actorUserId: SEED_IDS.ownerUser,
        action: 'SEED_INITIALIZED',
        targetType: 'CafeSettings',
        targetId: '1',
        metadata: { synthetic: true, environment: process.env.NODE_ENV ?? 'development' },
      },
    });
  }, { timeout: 60000, maxWait: 15000 });
}

async function main(): Promise<void> {
  loadDotEnvFiles();
  const env = parseEnv(process.env);
  requireDatabaseUrl(env);

  const prisma = createPrismaClient();
  try {
    await seedDatabase(prisma);
    console.log('Seed completed idempotently with synthetic development data.');
  } finally {
    await prisma.$disconnect();
  }
}

const isEntryPoint = process.argv[1] === fileURLToPath(import.meta.url);
if (isEntryPoint) {
  main().catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
