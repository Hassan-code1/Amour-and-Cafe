import {
  canTransitionOrderStatus,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  extractAvailableDietaryTags,
  filterMenuItems,
  getOrderCancellationEligibility,
  MENU_CATEGORY_NAMES,
  normalizeTrackCode,
  phonesMatch,
  PROVISIONAL_PUBLIC_SETTINGS,
  type BusinessHoursEntryDto,
  type MenuCatalogDto,
  type MenuCategoryDto,
  type MenuFilterQuery,
  type MenuItemDto,
  type OrderStatus,
  type PublicOrderItemSnapshotDto,
  type PublicOrderTrackingDto,
  type PublicReservationTrackingDto,
  type ReservationAvailabilityDto,
  type ReservationStatus,
  type StaffMenuCategory,
  type StaffOrderItemJson,
  type StaffOrderStatus,
  type StaffReservationStatus,
} from '@cafe/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash, randomInt } from 'node:crypto';
import { HttpError } from '../../lib/http-error.js';
import { calculateOrderTotalsPaise } from '../../lib/money.js';
import {
  getCafeDayOfWeek,
  toCafeDateString,
  toCafeTimeString,
  zonedDateTimeToUtc,
} from '../../lib/time.js';
import { generateTrackingToken } from '../../lib/tokens.js';
import type { MenuRepository } from '../menu/repository.js';
import type {
  CreateOrderCommand,
  CreateOrderResult,
  OrderRepository,
} from '../orders/repository.js';
import {
  computeReservationAvailability,
  type CreateReservationCommand,
  type CreateReservationResult,
  type GetAvailabilityQuery,
  type ReservationRepository,
} from '../reservations/repository.js';

export interface SupabaseMenuItemRow {
  id: string;
  slug: string;
  name: string;
  category: StaffMenuCategory;
  description: string;
  price_inr: number;
  dietary_tag: 'Vegetarian' | 'Vegan' | 'Eggetarian' | 'Non-Vegetarian';
  prep_time_mins: number;
  image_path: string;
  is_featured: boolean;
  is_available: boolean;
  is_archived: boolean;
  created_at: string;
}

export interface SupabaseOrderRow {
  id: string;
  tracking_code: string;
  tracking_token: string | null;
  customer_name: string;
  customer_phone: string;
  order_type: 'pickup' | 'dine_in';
  table_label: string | null;
  notes: string | null;
  source: string;
  items: unknown;
  subtotal_inr: number;
  tax_inr: number;
  total_inr: number;
  status: StaffOrderStatus;
  cancel_reason: string | null;
  is_seeded: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupabaseReservationRow {
  id: string;
  booking_code: string;
  tracking_token: string | null;
  customer_name: string;
  customer_phone: string;
  reservation_date: string;
  time_slot: string;
  guests: number;
  special_request: string | null;
  status: StaffReservationStatus;
  is_seeded: boolean;
  created_at: string;
}

const CATEGORY_METADATA: Record<
  StaffMenuCategory,
  { id: string; slug: string; description: string; sortOrder: number }
> = {
  'Signature Coffee': {
    id: 'cat-signature-coffee',
    slug: 'signature-coffee',
    description:
      'Double-shot espresso, cortados, cold brews, and citrus-tonic pours pulled to order.',
    sortOrder: 1,
  },
  'Artisanal Teas': {
    id: 'cat-artisanal-teas',
    slug: 'artisanal-teas',
    description:
      'Single-estate Assam chai blends and saffron-steeped infusions for unhurried afternoons.',
    sortOrder: 2,
  },
  'All-Day Savoury': {
    id: 'cat-all-day-savoury',
    slug: 'all-day-savoury',
    description:
      'Country sourdough tartines, warm pressed ciabattas, focaccia, and crisp shareables.',
    sortOrder: 3,
  },
  'Patisserie & Desserts': {
    id: 'cat-patisserie-desserts',
    slug: 'patisserie-desserts',
    description:
      'Laminated French butter viennoiserie, Basque cheesecake, and house-soaked tres leches.',
    sortOrder: 4,
  },
  'Student Combos': {
    id: 'cat-student-combos',
    slug: 'student-combos',
    description:
      'Thoughtful coffee and bake pairings priced for campus mornings near IIIT Kota.',
    sortOrder: 5,
  },
};

function mapSupabaseMenuRowToDto(row: SupabaseMenuItemRow): MenuItemDto {
  const catMeta = CATEGORY_METADATA[row.category];

  return {
    id: row.id,
    categoryId: catMeta.id,
    categorySlug: catMeta.slug,
    categoryName: row.category,
    name: row.name,
    slug: row.slug,
    description: row.description,
    basePricePaise: row.price_inr * 100,
    imageUrl: row.image_path,
    imageAlt: `${row.name} at Amour Cafe`,
    dietaryTags: [row.dietary_tag.toLowerCase()],
    allergens: [],
    prepTimeMinutes: row.prep_time_mins,
    isAvailable: row.is_available,
    isFeatured: row.is_featured,
    sortOrder: row.is_featured ? 0 : 10,
    optionGroups: [],
  };
}

export class SupabaseMenuRepository implements MenuRepository {
  constructor(private readonly client: SupabaseClient) {}

  async getPublicCatalog(
    filters: MenuFilterQuery = {},
  ): Promise<MenuCatalogDto> {
    const { data, error } = await this.client
      .from('menu_items')
      .select('*')
      .eq('is_archived', false)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to load menu catalog.');
    }

    const rows = data as SupabaseMenuItemRow[];
    const allItems = rows.map(mapSupabaseMenuRowToDto);

    const categories: MenuCategoryDto[] = MENU_CATEGORY_NAMES.map((name) => {
      const meta = CATEGORY_METADATA[name];
      return {
        id: meta.id,
        name,
        slug: meta.slug,
        description: meta.description,
        sortOrder: meta.sortOrder,
      };
    });

    const availableDietaryTags = extractAvailableDietaryTags(allItems);
    const items = filterMenuItems(allItems, filters);

    return {
      categories,
      items,
      availableDietaryTags,
      isProvisional: false,
    };
  }

  async getPublicItemBySlug(slug: string): Promise<MenuItemDto | null> {
    const { data, error } = await this.client
      .from('menu_items')
      .select('*')
      .eq('slug', slug)
      .eq('is_archived', false)
      .maybeSingle<SupabaseMenuItemRow>();

    if (error) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to load menu item.');
    }

    return data ? mapSupabaseMenuRowToDto(data) : null;
  }
}

export function mapStaffOrderStatusToPublic(
  status: StaffOrderStatus,
): OrderStatus {
  switch (status) {
    case 'placed':
      return 'PENDING';
    case 'accepted':
      return 'CONFIRMED';
    case 'preparing':
      return 'PREPARING';
    case 'ready':
      return 'READY';
    case 'completed':
      return 'COMPLETED';
    case 'cancelled':
      return 'CANCELLED';
  }
}

export function mapPublicOrderStatusToStaff(
  status: OrderStatus,
): StaffOrderStatus {
  switch (status) {
    case 'PENDING':
      return 'placed';
    case 'CONFIRMED':
      return 'accepted';
    case 'PREPARING':
      return 'preparing';
    case 'READY':
      return 'ready';
    case 'COMPLETED':
      return 'completed';
    case 'CANCELLED':
      return 'cancelled';
  }
}

export function parseOrderItemsJson(raw: unknown): StaffOrderItemJson[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const parsed: StaffOrderItemJson[] = [];
  for (const entry of raw) {
    if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>;
      const name = typeof obj.name === 'string' ? obj.name : 'Menu Item';
      const qty = typeof obj.qty === 'number' && obj.qty > 0 ? obj.qty : 1;
      const unitPrice =
        typeof obj.unit_price_inr === 'number' && obj.unit_price_inr >= 0
          ? obj.unit_price_inr
          : 0;
      const itemId = typeof obj.item_id === 'string' ? obj.item_id : null;
      const notes = typeof obj.notes === 'string' ? obj.notes : null;
      parsed.push({
        item_id: itemId,
        name,
        qty,
        unit_price_inr: unitPrice,
        notes,
      });
    }
  }
  return parsed;
}

function mapSupabaseOrderRowToPublicDto(
  row: SupabaseOrderRow,
): PublicOrderTrackingDto {
  const parsedItems = parseOrderItemsJson(row.items);
  const items: PublicOrderItemSnapshotDto[] =
    parsedItems.length > 0
      ? parsedItems.map((entry, idx) => ({
          id: entry.item_id || `${row.id}-${String(idx)}`,
          itemNameSnapshot: entry.name,
          unitBasePricePaise: entry.unit_price_inr * 100,
          selectedOptionsSnapshot: [],
          quantity: entry.qty,
          lineTotalPaise: entry.unit_price_inr * entry.qty * 100,
        }))
      : [
          {
            id: row.id,
            itemNameSnapshot: 'Amour Cafe Order',
            unitBasePricePaise: row.total_inr * 100,
            selectedOptionsSnapshot: [],
            quantity: 1,
            lineTotalPaise: row.total_inr * 100,
          },
        ];

  const createdMs = new Date(row.created_at).getTime();
  const estimatedReadyAt = Number.isFinite(createdMs)
    ? new Date(createdMs + 20 * 60_000).toISOString()
    : null;

  return {
    orderNumber: row.tracking_code,
    trackingToken: row.tracking_token || row.tracking_code,
    fulfilmentType: row.order_type === 'dine_in' ? 'DINE_IN' : 'PICKUP',
    tableLabel: row.table_label,
    customerName: row.customer_name,
    status: mapStaffOrderStatusToPublic(row.status),
    paymentMethod: 'PAY_AT_COUNTER',
    paymentStatus: row.status === 'completed' ? 'PAID' : 'UNPAID',
    currency: DEFAULT_CURRENCY,
    subtotalPaise: row.subtotal_inr * 100,
    taxPaise: row.tax_inr * 100,
    totalPaise: row.total_inr * 100,
    estimatedReadyAt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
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

function generateAmrTrackingCode(): string {
  return `AMR-${String(randomInt(1000, 9999))}`;
}

export class SupabaseOrderRepository implements OrderRepository {
  private readonly idempotencyCache = new Map<
    string,
    { fingerprint: string; order: PublicOrderTrackingDto }
  >();

  constructor(private readonly client: SupabaseClient) {}

  async createOrder(command: CreateOrderCommand): Promise<CreateOrderResult> {
    const { input, normalizedPhone, now } = command;
    const settings = PROVISIONAL_PUBLIC_SETTINGS;

    const cafeDate = toCafeDateString(now, settings.timezone);
    const cafeTime = toCafeTimeString(now, settings.timezone);
    const dayOfWeek = getCafeDayOfWeek(now, settings.timezone);
    const todayHours = settings.businessHours.find(
      (entry) => entry.dayOfWeek === dayOfWeek,
    );
    if (!isWithinHours(cafeTime, todayHours)) {
      throw new HttpError(
        409,
        'CONFLICT',
        'The cafe is currently closed for online orders. Please check our opening hours.',
      );
    }

    const itemIds = [...new Set(input.items.map((item) => item.menuItemId))];
    const { data: menuRows, error: menuError } = await this.client
      .from('menu_items')
      .select('*')
      .in('id', itemIds)
      .eq('is_archived', false);

    if (menuError) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to verify menu item pricing.',
      );
    }

    const menuById = new Map<string, SupabaseMenuItemRow>();
    for (const row of menuRows as SupabaseMenuItemRow[]) {
      menuById.set(row.id, row);
    }

    const jsonItems: StaffOrderItemJson[] = [];
    const lineTotalsPaise: number[] = [];

    for (const line of input.items) {
      const menuItem = menuById.get(line.menuItemId);
      if (!menuItem) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'One or more menu items are unavailable or no longer on the menu.',
        );
      }
      if (!menuItem.is_available) {
        throw new HttpError(
          409,
          'CONFLICT',
          `${menuItem.name} is currently sold out.`,
        );
      }

      jsonItems.push({
        item_id: menuItem.id,
        name: menuItem.name,
        qty: line.quantity,
        unit_price_inr: menuItem.price_inr,
        notes: input.notes?.trim() || null,
      });
      lineTotalsPaise.push(menuItem.price_inr * 100 * line.quantity);
    }

    const totalsPaise = calculateOrderTotalsPaise({
      lineTotalsPaise,
      taxRateBps: settings.taxRateBps,
      pricesIncludeTax: settings.pricesIncludeTax,
    });
    const totalInr = Math.round(totalsPaise.totalPaise / 100);
    const subtotalInr = Math.round(totalsPaise.subtotalPaise / 100);
    const taxInr = Math.max(0, totalInr - subtotalInr);

    const tableLabel =
      input.fulfilmentType === 'DINE_IN'
        ? input.tableLabel?.trim() || null
        : null;
    const notes = input.notes?.trim() || null;
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          fulfilmentType: input.fulfilmentType,
          tableLabel,
          customerName: input.customerName.trim(),
          customerPhone: normalizedPhone,
          notes,
          items: input.items,
        }),
      )
      .digest('hex');

    const cached = this.idempotencyCache.get(input.idempotencyKey);
    if (cached) {
      if (cached.fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'CONFLICT',
          'This submission key was already used for a different order.',
        );
      }
      return { order: cached.order, created: false };
    }

    const trackingToken = generateTrackingToken();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const trackingCode =
        attempt < 4
          ? generateAmrTrackingCode()
          : `AMR-${cafeDate.replaceAll('-', '').slice(-4)}${String(randomInt(10, 99))}`;

      const { data, error } = await this.client
        .from('orders')
        .insert({
          tracking_code: trackingCode,
          tracking_token: trackingToken,
          customer_name: input.customerName.trim(),
          customer_phone: normalizedPhone,
          order_type: input.fulfilmentType === 'DINE_IN' ? 'dine_in' : 'pickup',
          table_label: tableLabel,
          notes,
          source: 'website',
          items: jsonItems,
          subtotal_inr: subtotalInr,
          tax_inr: taxInr,
          total_inr: totalInr,
          status: 'placed',
          cancel_reason: null,
          is_seeded: false,
        })
        .select('*')
        .single<SupabaseOrderRow>();

      if (!error) {
        const dto = mapSupabaseOrderRowToPublicDto(data);
        this.idempotencyCache.set(input.idempotencyKey, {
          fingerprint,
          order: dto,
        });
        return { order: dto, created: true };
      }

      if (error.code === '23505') {
        continue;
      }

      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to create order right now.',
      );
    }

    throw new HttpError(
      500,
      'INTERNAL_ERROR',
      'Unable to allocate a unique tracking code. Please retry.',
    );
  }

  async findPublicOrderByToken(
    trackingToken: string,
  ): Promise<PublicOrderTrackingDto | null> {
    const { data, error } = await this.client
      .from('orders')
      .select('*')
      .eq('tracking_token', trackingToken)
      .maybeSingle<SupabaseOrderRow>();

    if (error) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to load order.');
    }

    return data ? mapSupabaseOrderRowToPublicDto(data) : null;
  }

  async findOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
  ): Promise<PublicOrderTrackingDto | null> {
    const normalized = normalizeTrackCode(orderCode);
    const { data, error } = await this.client
      .from('orders')
      .select('*')
      .eq('tracking_code', normalized)
      .maybeSingle<SupabaseOrderRow>();

    if (error) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to look up order.');
    }

    if (!data || !phonesMatch(data.customer_phone, phone)) {
      return null;
    }

    return mapSupabaseOrderRowToPublicDto(data);
  }

  async cancelOrderByCodeAndPhone(
    orderCode: string,
    phone: string,
  ): Promise<PublicOrderTrackingDto> {
    const normalized = normalizeTrackCode(orderCode);
    const { data: existing, error } = await this.client
      .from('orders')
      .select('*')
      .eq('tracking_code', normalized)
      .maybeSingle<SupabaseOrderRow>();

    if (error) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to look up order.');
    }

    if (!existing || !phonesMatch(existing.customer_phone, phone)) {
      throw new HttpError(404, 'NOT_FOUND', 'Order not found');
    }

    const publicStatus = mapStaffOrderStatusToPublic(existing.status);
    const eligibility = getOrderCancellationEligibility(publicStatus);
    if (!eligibility.canCancel) {
      throw new HttpError(
        409,
        'CONFLICT',
        eligibility.cancellationBlockedReason ??
          'This order can no longer be cancelled online.',
      );
    }

    const { data: updated, error: updateError } = await this.client
      .from('orders')
      .update({
        status: 'cancelled',
        cancel_reason: 'Cancelled by guest online',
      })
      .eq('id', existing.id)
      .select('*')
      .single<SupabaseOrderRow>();

    if (updateError) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to cancel order right now.',
      );
    }

    return mapSupabaseOrderRowToPublicDto(updated);
  }

  async transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
  ): Promise<PublicOrderTrackingDto> {
    const { data: existing, error } = await this.client
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle<SupabaseOrderRow>();

    if (error) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to load order.');
    }
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Order not found');
    }

    const currentPublicStatus = mapStaffOrderStatusToPublic(existing.status);
    if (!canTransitionOrderStatus(currentPublicStatus, nextStatus)) {
      throw new HttpError(
        409,
        'CONFLICT',
        `Cannot transition order from ${currentPublicStatus} to ${nextStatus}`,
      );
    }

    const { data: updated, error: updateError } = await this.client
      .from('orders')
      .update({
        status: mapPublicOrderStatusToStaff(nextStatus),
      })
      .eq('id', orderId)
      .select('*')
      .single<SupabaseOrderRow>();

    if (updateError) {
      throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to update order.');
    }

    return mapSupabaseOrderRowToPublicDto(updated);
  }
}

export function mapStaffReservationStatusToPublic(
  status: StaffReservationStatus,
): ReservationStatus {
  switch (status) {
    case 'pending':
    case 'confirmed':
      return 'CONFIRMED';
    case 'checked_in':
      return 'SEATED';
    case 'completed':
      return 'COMPLETED';
    case 'cancelled':
      return 'CANCELLED';
    case 'no_show':
      return 'NO_SHOW';
  }
}

function mapSupabaseReservationToPublicDto(
  row: SupabaseReservationRow,
  now: Date,
): PublicReservationTrackingDto {
  const settings = PROVISIONAL_PUBLIC_SETTINGS;
  const publicStatus = mapStaffReservationStatusToPublic(row.status);
  const slotStartUtc = zonedDateTimeToUtc(
    row.reservation_date,
    row.time_slot,
    settings.timezone,
  );
  const cutoffUtc = new Date(
    slotStartUtc.getTime() - settings.cancellationCutoffMinutes * 60_000,
  );

  let canCancel = true;
  let cancellationBlockedReason: string | null = null;
  if (publicStatus === 'CANCELLED') {
    canCancel = false;
    cancellationBlockedReason = 'This reservation has already been cancelled.';
  } else if (publicStatus !== 'CONFIRMED') {
    canCancel = false;
    cancellationBlockedReason =
      'Only confirmed reservations can be cancelled online. Please contact the cafe directly.';
  } else if (now.getTime() > cutoffUtc.getTime()) {
    canCancel = false;
    cancellationBlockedReason = `Online cancellation closes ${String(settings.cancellationCutoffMinutes)} minutes before your seating time. Please call the cafe for assistance.`;
  }

  return {
    confirmationCode: row.booking_code,
    trackingToken: row.tracking_token || row.booking_code,
    reservationDate: row.reservation_date,
    slotTime: row.time_slot,
    durationMinutes: settings.slotDurationMinutes,
    partySize: row.guests,
    customerName: row.customer_name,
    status: publicStatus,
    timezone: settings.timezone || DEFAULT_TIMEZONE,
    cancellationCutoffMinutes: settings.cancellationCutoffMinutes,
    canCancel,
    cancellationBlockedReason,
    cancelledAt: row.status === 'cancelled' ? row.created_at : null,
    createdAt: row.created_at,
    updatedAt: row.created_at,
  };
}

function generateTblBookingCode(): string {
  return `TBL-${String(randomInt(1000, 9999))}`;
}

export class SupabaseReservationRepository implements ReservationRepository {
  private readonly idempotencyCache = new Map<
    string,
    { fingerprint: string; reservation: PublicReservationTrackingDto }
  >();
  private readonly maxCoversPerSlot = 24;

  constructor(private readonly client: SupabaseClient) {}

  private async loadUsedCoversBySlot(
    date: string,
  ): Promise<Map<string, number>> {
    const { data, error } = await this.client
      .from('reservations')
      .select('time_slot, guests, status')
      .eq('reservation_date', date)
      .in('status', ['pending', 'confirmed', 'checked_in']);

    if (error) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to check table availability.',
      );
    }

    const used = new Map<string, number>();
    for (const row of data as Array<{
      time_slot: string;
      guests: number;
      status: string;
    }>) {
      used.set(row.time_slot, (used.get(row.time_slot) ?? 0) + row.guests);
    }
    return used;
  }

  async getAvailability(
    query: GetAvailabilityQuery,
    now: Date,
  ): Promise<ReservationAvailabilityDto> {
    const settings = PROVISIONAL_PUBLIC_SETTINGS;
    const usedCoversBySlot = await this.loadUsedCoversBySlot(query.date);

    return computeReservationAvailability({
      context: {
        timezone: settings.timezone,
        slotIntervalMinutes: settings.slotIntervalMinutes,
        slotDurationMinutes: settings.slotDurationMinutes,
        maxCoversPerSlot: this.maxCoversPerSlot,
        maxPartySize: settings.maxPartySize,
        bookingAdvanceDays: settings.bookingAdvanceDays,
        minBookingNoticeMinutes: settings.minBookingNoticeMinutes,
        cancellationCutoffMinutes: settings.cancellationCutoffMinutes,
        businessHours: settings.businessHours,
        blackouts: settings.upcomingBlackouts,
      },
      date: query.date,
      partySize: query.partySize,
      usedCoversBySlot,
      now,
    });
  }

  async createReservation(
    command: CreateReservationCommand,
  ): Promise<CreateReservationResult> {
    const { input, normalizedPhone, now } = command;
    const specialRequests = input.specialRequests?.trim() || null;
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify({
          reservationDate: input.reservationDate,
          slotTime: input.slotTime,
          partySize: input.partySize,
          customerName: input.customerName.trim(),
          customerPhone: normalizedPhone,
          specialRequests,
        }),
      )
      .digest('hex');

    const cached = this.idempotencyCache.get(input.idempotencyKey);
    if (cached) {
      if (cached.fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'CONFLICT',
          'This submission key was already used for a different reservation.',
        );
      }
      return { reservation: cached.reservation, created: false };
    }

    const availability = await this.getAvailability(
      { date: input.reservationDate, partySize: input.partySize },
      now,
    );

    if (!availability.isBookableDate) {
      const isRangeError =
        availability.unavailableReason === 'PAST_DATE' ||
        availability.unavailableReason === 'BEYOND_ADVANCE_WINDOW';
      throw new HttpError(
        isRangeError ? 400 : 409,
        isRangeError ? 'VALIDATION_ERROR' : 'CONFLICT',
        availability.unavailableMessage ??
          'Reservations are unavailable on the selected date.',
        {
          reason: 'SLOT_UNAVAILABLE',
          availability,
        },
      );
    }

    const slot = availability.slots.find(
      (entry) => entry.slotTime === input.slotTime,
    );
    if (!slot) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'The selected time slot is not offered within business hours.',
        {
          reason: 'SLOT_UNAVAILABLE',
          availability,
        },
      );
    }
    if (slot.unavailableReason === 'NOTICE_CUTOFF') {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        `Reservations require at least ${String(availability.minBookingNoticeMinutes)} minutes advance notice.`,
        {
          reason: 'SLOT_UNAVAILABLE',
          availability,
        },
      );
    }
    if (!slot.available) {
      throw new HttpError(
        409,
        'CONFLICT',
        'This time slot no longer has enough seats for your party. Please choose another available time.',
        {
          reason: slot.unavailableReason ?? 'SLOT_FULL',
          availability,
        },
      );
    }

    const trackingToken = generateTrackingToken();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const bookingCode =
        attempt < 4
          ? generateTblBookingCode()
          : `TBL-${String(randomInt(10000, 99999))}`;

      const { data, error } = await this.client
        .from('reservations')
        .insert({
          booking_code: bookingCode,
          tracking_token: trackingToken,
          customer_name: input.customerName.trim(),
          customer_phone: normalizedPhone,
          reservation_date: input.reservationDate,
          time_slot: input.slotTime,
          guests: input.partySize,
          special_request: specialRequests,
          status: 'confirmed',
          is_seeded: false,
        })
        .select('*')
        .single<SupabaseReservationRow>();

      if (!error) {
        const dto = mapSupabaseReservationToPublicDto(data, now);
        this.idempotencyCache.set(input.idempotencyKey, {
          fingerprint,
          reservation: dto,
        });
        return { reservation: dto, created: true };
      }

      if (error.code === '23505') {
        continue;
      }

      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to create reservation right now.',
      );
    }

    throw new HttpError(
      500,
      'INTERNAL_ERROR',
      'Unable to allocate a unique booking code. Please retry.',
    );
  }

  async findPublicReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null> {
    const { data, error } = await this.client
      .from('reservations')
      .select('*')
      .eq('tracking_token', trackingToken)
      .maybeSingle<SupabaseReservationRow>();

    if (error) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to load reservation.',
      );
    }

    return data ? mapSupabaseReservationToPublicDto(data, now) : null;
  }

  async findReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null> {
    const normalized = normalizeTrackCode(confirmationCode);
    const { data, error } = await this.client
      .from('reservations')
      .select('*')
      .eq('booking_code', normalized)
      .maybeSingle<SupabaseReservationRow>();

    if (error) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to look up reservation.',
      );
    }

    if (!data || !phonesMatch(data.customer_phone, phone)) {
      return null;
    }

    return mapSupabaseReservationToPublicDto(data, now);
  }

  private async cancelRow(
    row: SupabaseReservationRow,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const dto = mapSupabaseReservationToPublicDto(row, now);
    if (!dto.canCancel) {
      throw new HttpError(
        409,
        'CONFLICT',
        dto.cancellationBlockedReason ??
          'This reservation can no longer be cancelled online.',
      );
    }

    const { data: updated, error } = await this.client
      .from('reservations')
      .update({ status: 'cancelled' })
      .eq('id', row.id)
      .select('*')
      .single<SupabaseReservationRow>();

    if (error) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to cancel reservation right now.',
      );
    }

    return mapSupabaseReservationToPublicDto(updated, now);
  }

  async cancelReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const { data: existing, error } = await this.client
      .from('reservations')
      .select('*')
      .eq('tracking_token', trackingToken)
      .maybeSingle<SupabaseReservationRow>();

    if (error) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to load reservation.',
      );
    }
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.cancelRow(existing, now);
  }

  async cancelReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const normalized = normalizeTrackCode(confirmationCode);
    const { data: existing, error } = await this.client
      .from('reservations')
      .select('*')
      .eq('booking_code', normalized)
      .maybeSingle<SupabaseReservationRow>();

    if (error) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Unable to look up reservation.',
      );
    }
    if (!existing || !phonesMatch(existing.customer_phone, phone)) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.cancelRow(existing, now);
  }
}
