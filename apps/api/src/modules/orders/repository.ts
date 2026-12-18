import {
  canTransitionOrderStatus,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  getOrderCancellationEligibility,
  normalizeTrackCode,
  phonesMatch,
  PROVISIONAL_MENU_CATALOG,
  PROVISIONAL_PUBLIC_SETTINGS,
  SelectedOptionSnapshotSchema,
  validateItemOptionSelections,
  type BusinessHoursEntryDto,
  type CreateOrderRequestDto,
  type CurrencyCode,
  type MenuItemDto,
  type OrderStatus,
  type PublicCafeSettingsDto,
  type PublicOrderItemSnapshotDto,
  type PublicOrderTrackingDto,
  type SelectedOptionSnapshot,
  type UpcomingBlackoutDto,
} from '@cafe/shared';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { HttpError } from '../../lib/http-error.js';
import {
  calculateOrderLineTotalPaise,
  calculateOrderTotalsPaise,
} from '../../lib/money.js';
import {
  formatDateOnlyUtc,
  getCafeDayOfWeek,
  parseDateOnlyUtc,
  toCafeDateString,
  toCafeTimeString,
} from '../../lib/time.js';
import {
  generateOrderNumber,
  generateTrackingToken,
} from '../../lib/tokens.js';

export interface CreateOrderCommand {
  input: CreateOrderRequestDto;
  normalizedPhone: string;
  now: Date;
}

export interface CreateOrderResult {
  order: PublicOrderTrackingDto;
  created: boolean;
}

export interface OrderRepository {
  createOrder(command: CreateOrderCommand): Promise<CreateOrderResult>;
  findPublicOrderByToken(
    trackingToken: string,
  ): Promise<PublicOrderTrackingDto | null>;
  findOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
  ): Promise<PublicOrderTrackingDto | null>;
  cancelOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicOrderTrackingDto>;
  transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
  ): Promise<PublicOrderTrackingDto>;
}

interface PreparedOrderItem {
  menuItemId: string;
  itemNameSnapshot: string;
  unitBasePricePaise: number;
  selectedOptionsSnapshot: SelectedOptionSnapshot[];
  quantity: number;
  lineTotalPaise: number;
}

interface PreparedOrderDraft {
  cafeDate: string;
  fulfilmentType: 'PICKUP' | 'DINE_IN';
  tableLabel: string | null;
  customerName: string;
  customerPhone: string;
  notes: string | null;
  currency: CurrencyCode;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  estimatedReadyAt: Date | null;
  items: PreparedOrderItem[];
  fingerprint: string;
}

interface AuthoritativeOrderContext {
  timezone: string;
  currency: CurrencyCode;
  taxRateBps: number;
  pricesIncludeTax: boolean;
  pickupEnabled: boolean;
  dineInEnabled: boolean;
  pickupLeadTimeMinutes: number;
  businessHours: readonly BusinessHoursEntryDto[];
  blackouts: readonly UpcomingBlackoutDto[];
  menuItemsById: ReadonlyMap<string, MenuItemDto>;
}

function buildOrderRequestFingerprint(input: {
  fulfilmentType: 'PICKUP' | 'DINE_IN';
  tableLabel: string | null;
  customerName: string;
  customerPhone: string;
  notes: string | null;
  items: readonly {
    menuItemId: string;
    selectedOptionIds: readonly string[];
    quantity: number;
  }[];
}): string {
  const canonical = {
    fulfilmentType: input.fulfilmentType,
    tableLabel: input.tableLabel,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone,
    notes: input.notes,
    items: input.items.map((line) => ({
      menuItemId: line.menuItemId,
      selectedOptionIds: [...new Set(line.selectedOptionIds)].sort((a, b) =>
        a.localeCompare(b),
      ),
      quantity: line.quantity,
    })),
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

function isWithinHours(
  timeString: string,
  hours: BusinessHoursEntryDto | undefined,
): boolean {
  if (!hours || !hours.isOpen) {
    return false;
  }
  if (hours.openTime <= hours.closeTime) {
    return timeString >= hours.openTime && timeString < hours.closeTime;
  }
  return timeString >= hours.openTime || timeString < hours.closeTime;
}

function prepareAuthoritativeOrderDraft(
  context: AuthoritativeOrderContext,
  input: CreateOrderRequestDto,
  normalizedPhone: string,
  now: Date,
): PreparedOrderDraft {
  if (input.fulfilmentType === 'PICKUP' && !context.pickupEnabled) {
    throw new HttpError(
      409,
      'CONFLICT',
      'Counter pickup ordering is currently disabled.',
    );
  }
  if (input.fulfilmentType === 'DINE_IN' && !context.dineInEnabled) {
    throw new HttpError(
      409,
      'CONFLICT',
      'Dine-in table ordering is currently disabled.',
    );
  }

  const cafeDate = toCafeDateString(now, context.timezone);
  const cafeTime = toCafeTimeString(now, context.timezone);
  const dayOfWeek = getCafeDayOfWeek(now, context.timezone);

  const todayBlackout = context.blackouts.find((b) => b.date === cafeDate);
  if (todayBlackout?.ordersBlocked) {
    const reasonSuffix = todayBlackout.reason
      ? ` (${todayBlackout.reason})`
      : '';
    throw new HttpError(
      409,
      'CONFLICT',
      `Online ordering is unavailable today${reasonSuffix}.`,
    );
  }

  const todayHours = context.businessHours.find(
    (entry) => entry.dayOfWeek === dayOfWeek,
  );
  if (!isWithinHours(cafeTime, todayHours)) {
    throw new HttpError(
      409,
      'CONFLICT',
      'The cafe is currently closed for online orders. Please check our opening hours.',
    );
  }

  const preparedItems: PreparedOrderItem[] = [];
  let maxPrepMinutes = 0;

  for (const line of input.items) {
    const menuItem = context.menuItemsById.get(line.menuItemId);
    if (!menuItem) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'One or more menu items are unavailable or no longer on the menu.',
      );
    }

    if (!menuItem.isAvailable) {
      throw new HttpError(
        409,
        'CONFLICT',
        `${menuItem.name} is currently sold out.`,
      );
    }

    const validation = validateItemOptionSelections(
      menuItem,
      line.selectedOptionIds,
    );
    if (!validation.valid) {
      const hasUnavailableOpt = validation.groupErrors.some((err) =>
        err.message.includes('currently unavailable'),
      );
      throw new HttpError(
        hasUnavailableOpt ? 409 : 400,
        hasUnavailableOpt ? 'CONFLICT' : 'VALIDATION_ERROR',
        validation.groupErrors[0]?.message ??
          `Invalid option selections for ${menuItem.name}.`,
        {
          itemId: menuItem.id,
          itemName: menuItem.name,
          issues: validation.groupErrors,
        },
      );
    }

    const selectedOptionsSnapshot: SelectedOptionSnapshot[] =
      validation.selectedOptions.map((opt) => ({
        groupName: opt.groupName,
        optionName: opt.optionName,
        priceDeltaPaise: opt.priceDeltaPaise,
      }));

    const lineTotalPaise = calculateOrderLineTotalPaise(
      menuItem.basePricePaise,
      selectedOptionsSnapshot.map((opt) => opt.priceDeltaPaise),
      line.quantity,
    );

    if (menuItem.prepTimeMinutes !== null && menuItem.prepTimeMinutes > maxPrepMinutes) {
      maxPrepMinutes = menuItem.prepTimeMinutes;
    }

    preparedItems.push({
      menuItemId: menuItem.id,
      itemNameSnapshot: menuItem.name,
      unitBasePricePaise: menuItem.basePricePaise,
      selectedOptionsSnapshot,
      quantity: line.quantity,
      lineTotalPaise,
    });
  }

  const totals = calculateOrderTotalsPaise({
    lineTotalsPaise: preparedItems.map((item) => item.lineTotalPaise),
    taxRateBps: context.taxRateBps,
    pricesIncludeTax: context.pricesIncludeTax,
  });

  const leadMinutes =
    input.fulfilmentType === 'PICKUP'
      ? Math.max(context.pickupLeadTimeMinutes, maxPrepMinutes)
      : Math.max(15, maxPrepMinutes);

  const estimatedReadyAt = new Date(now.getTime() + leadMinutes * 60_000);
  const tableLabel =
    input.fulfilmentType === 'DINE_IN'
      ? input.tableLabel?.trim() || null
      : null;
  const notes = input.notes?.trim() || null;

  return {
    cafeDate,
    fulfilmentType: input.fulfilmentType,
    tableLabel,
    customerName: input.customerName.trim(),
    customerPhone: normalizedPhone,
    notes,
    currency: context.currency,
    subtotalPaise: totals.subtotalPaise,
    taxPaise: totals.taxPaise,
    totalPaise: totals.totalPaise,
    estimatedReadyAt,
    items: preparedItems,
    fingerprint: buildOrderRequestFingerprint({
      fulfilmentType: input.fulfilmentType,
      tableLabel,
      customerName: input.customerName.trim(),
      customerPhone: normalizedPhone,
      notes,
      items: input.items,
    }),
  };
}

function parseSelectedOptionsSnapshot(raw: unknown): SelectedOptionSnapshot[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const parsed: SelectedOptionSnapshot[] = [];
  for (const entry of raw) {
    const result = SelectedOptionSnapshotSchema.safeParse(entry);
    if (result.success) {
      parsed.push(result.data);
    }
  }
  return parsed;
}

type OrderWithItemsRow = Prisma.OrderGetPayload<{
  include: { items: true };
}>;

function mapPrismaOrderToPublicDto(
  order: OrderWithItemsRow,
  currency: CurrencyCode,
): PublicOrderTrackingDto {
  const items: PublicOrderItemSnapshotDto[] = order.items.map((item) => ({
    id: item.id,
    itemNameSnapshot: item.itemNameSnapshot,
    unitBasePricePaise: item.unitBasePricePaise,
    selectedOptionsSnapshot: parseSelectedOptionsSnapshot(
      item.selectedOptionsSnapshot,
    ),
    quantity: item.quantity,
    lineTotalPaise: item.lineTotalPaise,
  }));

  return {
    orderNumber: order.orderNumber,
    trackingToken: order.trackingToken,
    fulfilmentType: order.fulfilmentType,
    tableLabel: order.tableLabel,
    customerName: order.customerName,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    currency,
    subtotalPaise: order.subtotalPaise,
    taxPaise: order.taxPaise,
    totalPaise: order.totalPaise,
    estimatedReadyAt: order.estimatedReadyAt
      ? order.estimatedReadyAt.toISOString()
      : null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items,
  };
}

interface StoredProvisionalOrder {
  id: string;
  publicDto: PublicOrderTrackingDto;
  customerPhone: string;
  notes: string | null;
  fingerprint: string;
}

export interface ProvisionalOrderRepositoryOptions {
  settings?: PublicCafeSettingsDto;
  menuItems?: readonly MenuItemDto[];
}

export class ProvisionalOrderRepository implements OrderRepository {
  private settings: PublicCafeSettingsDto;
  private menuItems: MenuItemDto[];
  private readonly ordersByToken = new Map<string, StoredProvisionalOrder>();
  private readonly ordersById = new Map<string, StoredProvisionalOrder>();
  private readonly idempotencyRecords = new Map<
    string,
    { trackingToken: string; fingerprint: string }
  >();

  constructor(options: ProvisionalOrderRepositoryOptions = {}) {
    this.settings = options.settings ?? PROVISIONAL_PUBLIC_SETTINGS;
    this.menuItems = [...(options.menuItems ?? PROVISIONAL_MENU_CATALOG.items)];

    // Seed sample order matching prisma/seed.ts so tracking works in dev without DB.
    const seededPickup: PublicOrderTrackingDto = {
      orderNumber: 'ORD-20261214-0001',
      trackingToken: 'seed-track-order-pickup-00000000000001',
      fulfilmentType: 'PICKUP',
      tableLabel: null,
      customerName: 'Synthetic Guest One',
      status: 'PREPARING',
      paymentMethod: 'PAY_AT_COUNTER',
      paymentStatus: 'UNPAID',
      currency: DEFAULT_CURRENCY,
      subtotalPaise: 54286,
      taxPaise: 2714,
      totalPaise: 57000,
      estimatedReadyAt: '2026-12-14T10:20:00.000Z',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:05:00.000Z',
      items: [
        {
          id: '00000000-0000-4000-8000-000000000701',
          itemNameSnapshot: '[PLACEHOLDER] House Latte',
          unitBasePricePaise: 24000,
          selectedOptionsSnapshot: [
            {
              groupName: 'Milk Choice',
              optionName: 'Oat Milk',
              priceDeltaPaise: 4500,
            },
            {
              groupName: 'Cup Size',
              optionName: 'Regular (240 ml)',
              priceDeltaPaise: 0,
            },
          ],
          quantity: 2,
          lineTotalPaise: 57000,
        },
      ],
    };

    const seedRecord: StoredProvisionalOrder = {
      id: '00000000-0000-4000-8000-000000000601',
      publicDto: seededPickup,
      customerPhone: '+910000000001',
      notes: 'Synthetic pickup order',
      fingerprint: 'seed-fingerprint-1',
    };
    this.ordersByToken.set(seededPickup.trackingToken, seedRecord);
    this.ordersById.set(seedRecord.id, seedRecord);
  }

  setSettings(settings: PublicCafeSettingsDto): void {
    this.settings = settings;
  }

  setMenuItems(items: readonly MenuItemDto[]): void {
    this.menuItems = [...items];
  }

  createOrder(command: CreateOrderCommand): Promise<CreateOrderResult> {
    const { input, normalizedPhone, now } = command;

    const menuItemsById = new Map<string, MenuItemDto>();
    for (const item of this.menuItems) {
      menuItemsById.set(item.id, item);
    }

    const draft = prepareAuthoritativeOrderDraft(
      {
        timezone: this.settings.timezone,
        currency: this.settings.currency,
        taxRateBps: this.settings.taxRateBps,
        pricesIncludeTax: this.settings.pricesIncludeTax,
        pickupEnabled: this.settings.pickupEnabled,
        dineInEnabled: this.settings.dineInEnabled,
        pickupLeadTimeMinutes: this.settings.pickupLeadTimeMinutes,
        businessHours: this.settings.businessHours,
        blackouts: this.settings.upcomingBlackouts,
        menuItemsById,
      },
      input,
      normalizedPhone,
      now,
    );

    const existingIdem = this.idempotencyRecords.get(input.idempotencyKey);
    if (existingIdem) {
      if (existingIdem.fingerprint !== draft.fingerprint) {
        return Promise.reject(
          new HttpError(
            409,
            'CONFLICT',
            'This submission key was already used for a different order.',
          ),
        );
      }
      const existingOrder = this.ordersByToken.get(existingIdem.trackingToken);
      if (existingOrder) {
        return Promise.resolve({
          order: structuredClone(existingOrder.publicDto),
          created: false,
        });
      }
    }

    const orderId = randomUUID();
    const trackingToken = generateTrackingToken();
    let orderNumber = generateOrderNumber(draft.cafeDate);
    while (
      Array.from(this.ordersById.values()).some(
        (entry) => entry.publicDto.orderNumber === orderNumber,
      )
    ) {
      orderNumber = generateOrderNumber(draft.cafeDate);
    }

    const timestampIso = now.toISOString();
    const publicDto: PublicOrderTrackingDto = {
      orderNumber,
      trackingToken,
      fulfilmentType: draft.fulfilmentType,
      tableLabel: draft.tableLabel,
      customerName: draft.customerName,
      status: 'PENDING',
      paymentMethod: 'PAY_AT_COUNTER',
      paymentStatus: 'UNPAID',
      currency: draft.currency,
      subtotalPaise: draft.subtotalPaise,
      taxPaise: draft.taxPaise,
      totalPaise: draft.totalPaise,
      estimatedReadyAt: draft.estimatedReadyAt
        ? draft.estimatedReadyAt.toISOString()
        : null,
      createdAt: timestampIso,
      updatedAt: timestampIso,
      items: draft.items.map((item) => ({
        id: randomUUID(),
        itemNameSnapshot: item.itemNameSnapshot,
        unitBasePricePaise: item.unitBasePricePaise,
        selectedOptionsSnapshot: item.selectedOptionsSnapshot.map((opt) => ({
          ...opt,
        })),
        quantity: item.quantity,
        lineTotalPaise: item.lineTotalPaise,
      })),
    };

    const stored: StoredProvisionalOrder = {
      id: orderId,
      publicDto,
      customerPhone: draft.customerPhone,
      notes: draft.notes,
      fingerprint: draft.fingerprint,
    };

    this.ordersByToken.set(trackingToken, stored);
    this.ordersById.set(orderId, stored);
    this.idempotencyRecords.set(input.idempotencyKey, {
      trackingToken,
      fingerprint: draft.fingerprint,
    });

    return Promise.resolve({
      order: structuredClone(publicDto),
      created: true,
    });
  }

  findPublicOrderByToken(
    trackingToken: string,
  ): Promise<PublicOrderTrackingDto | null> {
    const found = this.ordersByToken.get(trackingToken);
    return Promise.resolve(found ? structuredClone(found.publicDto) : null);
  }

  private findStoredOrderByCode(rawCode: string): StoredProvisionalOrder | null {
    const normalized = normalizeTrackCode(rawCode);
    const candidates = normalized.startsWith('AMR-')
      ? [normalized, `ORD-${normalized.slice(4)}`]
      : [normalized];

    for (const stored of this.ordersById.values()) {
      if (candidates.includes(stored.publicDto.orderNumber.toUpperCase())) {
        return stored;
      }
    }
    return null;
  }

  findOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
  ): Promise<PublicOrderTrackingDto | null> {
    const found = this.findStoredOrderByCode(orderCode);
    if (!found || !phonesMatch(found.customerPhone, phone)) {
      return Promise.resolve(null);
    }
    return Promise.resolve(structuredClone(found.publicDto));
  }

  cancelOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicOrderTrackingDto> {
    const found = this.findStoredOrderByCode(orderCode);
    if (!found || !phonesMatch(found.customerPhone, phone)) {
      return Promise.reject(new HttpError(404, 'NOT_FOUND', 'Order not found'));
    }

    const eligibility = getOrderCancellationEligibility(found.publicDto.status);
    if (!eligibility.canCancel) {
      return Promise.reject(
        new HttpError(
          409,
          'CONFLICT',
          eligibility.cancellationBlockedReason ??
            'This order can no longer be cancelled online.',
        ),
      );
    }

    found.publicDto.status = 'CANCELLED';
    found.publicDto.updatedAt = now.toISOString();
    return Promise.resolve(structuredClone(found.publicDto));
  }

  transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
  ): Promise<PublicOrderTrackingDto> {
    const found = this.ordersById.get(orderId);
    if (!found) {
      return Promise.reject(new HttpError(404, 'NOT_FOUND', 'Order not found'));
    }
    if (!canTransitionOrderStatus(found.publicDto.status, nextStatus)) {
      return Promise.reject(
        new HttpError(
          409,
          'CONFLICT',
          `Cannot transition order from ${found.publicDto.status} to ${nextStatus}`,
        ),
      );
    }

    found.publicDto.status = nextStatus;
    found.publicDto.updatedAt = new Date().toISOString();
    return Promise.resolve(structuredClone(found.publicDto));
  }
}

export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createOrder(command: CreateOrderCommand): Promise<CreateOrderResult> {
    const { input, normalizedPhone, now } = command;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const [settingsRow, hoursRows, menuRows] = await Promise.all([
          tx.cafeSettings.findUnique({ where: { id: 1 } }),
          tx.businessHours.findMany({ orderBy: { dayOfWeek: 'asc' } }),
          tx.menuItem.findMany({
            where: {
              id: { in: input.items.map((item) => item.menuItemId) },
              isArchived: false,
              category: { isActive: true },
            },
            include: {
              category: true,
              optionGroups: {
                orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
                include: {
                  options: {
                    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
                  },
                },
              },
            },
          }),
        ]);

        const timezone = settingsRow?.timezone || DEFAULT_TIMEZONE;
        const currency: CurrencyCode =
          settingsRow?.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;
        const cafeDateStr = toCafeDateString(now, timezone);
        const blackoutRow = await tx.blackoutDate.findUnique({
          where: { date: parseDateOnlyUtc(cafeDateStr) },
        });

        const hoursByDay = new Map<number, BusinessHoursEntryDto>();
        for (const fallback of PROVISIONAL_PUBLIC_SETTINGS.businessHours) {
          hoursByDay.set(fallback.dayOfWeek, { ...fallback });
        }
        for (const row of hoursRows) {
          hoursByDay.set(row.dayOfWeek, {
            dayOfWeek: row.dayOfWeek,
            isOpen: row.isOpen,
            openTime: row.openTime,
            closeTime: row.closeTime,
          });
        }

        const menuItemsById = new Map<string, MenuItemDto>();
        for (const row of menuRows) {
          menuItemsById.set(row.id, {
            id: row.id,
            categoryId: row.categoryId,
            categorySlug: row.category.slug,
            categoryName: row.category.name,
            name: row.name,
            slug: row.slug,
            description: row.description,
            basePricePaise: row.basePricePaise,
            imageUrl: row.imageUrl,
            imageAlt: row.imageAlt,
            dietaryTags: [...row.dietaryTags],
            allergens: [...row.allergens],
            prepTimeMinutes: row.prepTimeMinutes,
            isAvailable: row.isAvailable,
            isFeatured: row.isFeatured,
            sortOrder: row.sortOrder,
            optionGroups: row.optionGroups.map((group) => ({
              id: group.id,
              name: group.name,
              isRequired: group.isRequired,
              minSelect: group.minSelect,
              maxSelect: group.maxSelect,
              sortOrder: group.sortOrder,
              options: group.options.map((opt) => ({
                id: opt.id,
                name: opt.name,
                priceDeltaPaise: opt.priceDeltaPaise,
                isAvailable: opt.isAvailable,
                sortOrder: opt.sortOrder,
              })),
            })),
          });
        }

        const draft = prepareAuthoritativeOrderDraft(
          {
            timezone,
            currency,
            taxRateBps: settingsRow?.taxRateBps ?? 500,
            pricesIncludeTax: settingsRow?.pricesIncludeTax ?? true,
            pickupEnabled: settingsRow?.pickupEnabled ?? true,
            dineInEnabled: settingsRow?.dineInEnabled ?? true,
            pickupLeadTimeMinutes: settingsRow?.pickupLeadTimeMinutes ?? 20,
            businessHours: Array.from(hoursByDay.values()),
            blackouts: blackoutRow
              ? [
                  {
                    date: formatDateOnlyUtc(blackoutRow.date),
                    reason: blackoutRow.reason,
                    ordersBlocked: blackoutRow.ordersBlocked,
                    reservationsBlocked: blackoutRow.reservationsBlocked,
                  },
                ]
              : [],
            menuItemsById,
          },
          input,
          normalizedPhone,
          now,
        );

        const existingPayment = await tx.payment.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: {
            order: {
              include: { items: true },
            },
          },
        });

        if (existingPayment) {
          if (
            existingPayment.order.totalPaise !== draft.totalPaise ||
            existingPayment.order.fulfilmentType !== draft.fulfilmentType ||
            existingPayment.order.customerPhone !== draft.customerPhone
          ) {
            throw new HttpError(
              409,
              'CONFLICT',
              'This submission key was already used for a different order.',
            );
          }
          return {
            order: mapPrismaOrderToPublicDto(existingPayment.order, currency),
            created: false,
          };
        }

        const createdOrder = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(draft.cafeDate),
            trackingToken: generateTrackingToken(),
            fulfilmentType: draft.fulfilmentType,
            tableLabel: draft.tableLabel,
            customerName: draft.customerName,
            customerPhone: draft.customerPhone,
            notes: draft.notes,
            status: 'PENDING',
            paymentMethod: 'PAY_AT_COUNTER',
            paymentStatus: 'UNPAID',
            subtotalPaise: draft.subtotalPaise,
            taxPaise: draft.taxPaise,
            totalPaise: draft.totalPaise,
            estimatedReadyAt: draft.estimatedReadyAt,
            items: {
              create: draft.items.map((item) => ({
                menuItemId: item.menuItemId,
                itemNameSnapshot: item.itemNameSnapshot,
                unitBasePricePaise: item.unitBasePricePaise,
                selectedOptionsSnapshot: item.selectedOptionsSnapshot,
                quantity: item.quantity,
                lineTotalPaise: item.lineTotalPaise,
              })),
            },
            payments: {
              create: {
                provider: 'COUNTER',
                idempotencyKey: input.idempotencyKey,
                amountPaise: draft.totalPaise,
                currency: draft.currency,
                status: 'PENDING',
              },
            },
          },
          include: { items: true },
        });

        return {
          order: mapPrismaOrderToPublicDto(createdOrder, currency),
          created: true,
        };
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.payment.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          include: {
            order: {
              include: { items: true },
            },
          },
        });
        if (existing) {
          const settingsRow = await this.prisma.cafeSettings.findUnique({
            where: { id: 1 },
          });
          const currency: CurrencyCode =
            settingsRow?.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;
          return {
            order: mapPrismaOrderToPublicDto(existing.order, currency),
            created: false,
          };
        }
      }
      throw error;
    }
  }

  async findPublicOrderByToken(
    trackingToken: string,
  ): Promise<PublicOrderTrackingDto | null> {
    const [order, settingsRow] = await Promise.all([
      this.prisma.order.findUnique({
        where: { trackingToken },
        include: { items: true },
      }),
      this.prisma.cafeSettings.findUnique({ where: { id: 1 } }),
    ]);

    if (!order) {
      return null;
    }

    const currency: CurrencyCode =
      settingsRow?.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;
    return mapPrismaOrderToPublicDto(order, currency);
  }

  private async findPrismaOrderByCode(
    tx: Pick<PrismaClient, 'order'>,
    rawCode: string,
  ): Promise<OrderWithItemsRow | null> {
    const normalized = normalizeTrackCode(rawCode);
    const candidates = normalized.startsWith('AMR-')
      ? [normalized, `ORD-${normalized.slice(4)}`]
      : [normalized];

    return tx.order.findFirst({
      where: {
        orderNumber: { in: candidates },
      },
      include: { items: true },
    });
  }

  async findOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
  ): Promise<PublicOrderTrackingDto | null> {
    const [order, settingsRow] = await Promise.all([
      this.findPrismaOrderByCode(this.prisma, orderCode),
      this.prisma.cafeSettings.findUnique({ where: { id: 1 } }),
    ]);

    if (!order || !phonesMatch(order.customerPhone, phone)) {
      return null;
    }

    const currency: CurrencyCode =
      settingsRow?.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;
    return mapPrismaOrderToPublicDto(order, currency);
  }

  async cancelOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
    _now: Date,
  ): Promise<PublicOrderTrackingDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findPrismaOrderByCode(tx, orderCode);
      if (!existing || !phonesMatch(existing.customerPhone, phone)) {
        throw new HttpError(404, 'NOT_FOUND', 'Order not found');
      }

      const eligibility = getOrderCancellationEligibility(existing.status);
      if (!eligibility.canCancel) {
        throw new HttpError(
          409,
          'CONFLICT',
          eligibility.cancellationBlockedReason ??
            'This order can no longer be cancelled online.',
        );
      }

      const updated = await tx.order.update({
        where: { id: existing.id },
        data: { status: 'CANCELLED' },
        include: { items: true },
      });

      const settingsRow = await tx.cafeSettings.findUnique({
        where: { id: 1 },
      });
      const currency: CurrencyCode =
        settingsRow?.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;
      return mapPrismaOrderToPublicDto(updated, currency);
    });
  }

  async transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
  ): Promise<PublicOrderTrackingDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Order not found');
      }

      if (!canTransitionOrderStatus(existing.status, nextStatus)) {
        throw new HttpError(
          409,
          'CONFLICT',
          `Cannot transition order from ${existing.status} to ${nextStatus}`,
        );
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: nextStatus },
        include: { items: true },
      });

      const settingsRow = await tx.cafeSettings.findUnique({
        where: { id: 1 },
      });
      const currency: CurrencyCode =
        settingsRow?.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;
      return mapPrismaOrderToPublicDto(updated, currency);
    });
  }
}
