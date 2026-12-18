import {
  ACTIVE_RESERVATION_STATUSES,
  DAY_OF_WEEK_LABELS,
  DEFAULT_TIMEZONE,
  formatTime12h,
  normalizeTrackCode,
  phonesMatch,
  PROVISIONAL_PUBLIC_SETTINGS,
  type BusinessHoursEntryDto,
  type CreateReservationRequestDto,
  type PublicCafeSettingsDto,
  type PublicReservationTrackingDto,
  type ReservationAvailabilityDto,
  type ReservationSlotDto,
  type ReservationStatus,
  type UpcomingBlackoutDto,
} from '@cafe/shared';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { HttpError } from '../../lib/http-error.js';
import {
  diffDateStringsInDays,
  formatDateOnlyUtc,
  formatMinutesToHhmm,
  parseDateOnlyUtc,
  parseTimeToMinutes,
  toCafeDateString,
  zonedDateTimeToUtc,
} from '../../lib/time.js';
import {
  generateReservationConfirmationCode,
  generateTrackingToken,
} from '../../lib/tokens.js';

export interface GetAvailabilityQuery {
  date: string;
  partySize: number;
}

export interface CreateReservationCommand {
  input: CreateReservationRequestDto;
  normalizedPhone: string;
  now: Date;
}

export interface CreateReservationResult {
  reservation: PublicReservationTrackingDto;
  created: boolean;
}

export interface ReservationRepository {
  getAvailability(
    query: GetAvailabilityQuery,
    now: Date,
  ): Promise<ReservationAvailabilityDto>;
  createReservation(
    command: CreateReservationCommand,
  ): Promise<CreateReservationResult>;
  findPublicReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null>;
  findReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null>;
  cancelReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto>;
  cancelReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto>;
}

interface ReservationPolicyContext {
  timezone: string;
  slotIntervalMinutes: number;
  slotDurationMinutes: number;
  maxCoversPerSlot: number;
  maxPartySize: number;
  bookingAdvanceDays: number;
  minBookingNoticeMinutes: number;
  cancellationCutoffMinutes: number;
  businessHours: readonly BusinessHoursEntryDto[];
  blackouts: readonly UpcomingBlackoutDto[];
}

interface StoredProvisionalReservation {
  id: string;
  confirmationCode: string;
  trackingToken: string;
  idempotencyKey: string | null;
  fingerprint: string;
  reservationDate: string;
  slotTime: string;
  durationMinutes: number;
  partySize: number;
  customerName: string;
  customerPhone: string;
  specialRequests: string | null;
  status: ReservationStatus;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function buildReservationRequestFingerprint(input: {
  reservationDate: string;
  slotTime: string;
  partySize: number;
  customerName: string;
  customerPhone: string;
  specialRequests: string | null;
}): string {
  const canonical = {
    reservationDate: input.reservationDate,
    slotTime: input.slotTime,
    partySize: input.partySize,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone,
    specialRequests: input.specialRequests,
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

function toAdvisoryLockKeys(dateStr: string, slotTime: string): {
  dateKey: number;
  slotKey: number;
} {
  const dateKey = Number(dateStr.replaceAll('-', ''));
  const slotKey = parseTimeToMinutes(slotTime);
  return { dateKey, slotKey };
}

function computeCancellationEligibility(params: {
  status: ReservationStatus;
  reservationDate: string;
  slotTime: string;
  timezone: string;
  cancellationCutoffMinutes: number;
  now: Date;
}): { canCancel: boolean; cancellationBlockedReason: string | null } {
  if (params.status === 'CANCELLED') {
    return {
      canCancel: false,
      cancellationBlockedReason: 'This reservation has already been cancelled.',
    };
  }
  if (params.status !== 'CONFIRMED') {
    return {
      canCancel: false,
      cancellationBlockedReason:
        'Only confirmed reservations can be cancelled online. Please contact the cafe directly.',
    };
  }

  const slotStartUtc = zonedDateTimeToUtc(
    params.reservationDate,
    params.slotTime,
    params.timezone,
  );
  const cutoffUtc = new Date(
    slotStartUtc.getTime() - params.cancellationCutoffMinutes * 60_000,
  );

  if (params.now.getTime() > cutoffUtc.getTime()) {
    return {
      canCancel: false,
      cancellationBlockedReason: `Online cancellation closes ${String(params.cancellationCutoffMinutes)} minutes before your seating time. Please call the cafe for assistance.`,
    };
  }

  return {
    canCancel: true,
    cancellationBlockedReason: null,
  };
}

function generateSlotTimesForHours(
  hours: BusinessHoursEntryDto,
  slotIntervalMinutes: number,
  slotDurationMinutes: number,
): string[] {
  if (!hours.isOpen) {
    return [];
  }

  const openMinutes = parseTimeToMinutes(hours.openTime);
  const closeMinutes = parseTimeToMinutes(hours.closeTime);
  if (closeMinutes <= openMinutes) {
    return [];
  }
  if (closeMinutes - openMinutes < slotDurationMinutes) {
    return [];
  }

  const slots: string[] = [];
  for (
    let startMin = openMinutes;
    startMin + slotDurationMinutes <= closeMinutes;
    startMin += slotIntervalMinutes
  ) {
    slots.push(formatMinutesToHhmm(startMin));
  }
  return slots;
}

export function computeReservationAvailability(params: {
  context: ReservationPolicyContext;
  date: string;
  partySize: number;
  usedCoversBySlot: ReadonlyMap<string, number>;
  now: Date;
}): ReservationAvailabilityDto {
  const { context, date, partySize, usedCoversBySlot, now } = params;

  if (partySize < 1 || partySize > context.maxPartySize) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      `Online reservations accept parties of 1 to ${String(context.maxPartySize)} guests. Please contact the cafe for larger groups.`,
      { maxPartySize: context.maxPartySize },
    );
  }

  const todayCafeDate = toCafeDateString(now, context.timezone);
  const dayDiff = diffDateStringsInDays(date, todayCafeDate);
  const dayOfWeek = parseDateOnlyUtc(date).getUTCDay();
  const hours =
    context.businessHours.find((entry) => entry.dayOfWeek === dayOfWeek) ?? null;
  const blackout =
    context.blackouts.find((entry) => entry.date === date) ?? null;

  const businessHoursSummary = hours
    ? {
        isOpen: hours.isOpen,
        openTime: hours.openTime,
        closeTime: hours.closeTime,
      }
    : null;

  const baseDto = {
    date,
    partySize,
    timezone: context.timezone,
    slotIntervalMinutes: context.slotIntervalMinutes,
    slotDurationMinutes: context.slotDurationMinutes,
    maxCoversPerSlot: context.maxCoversPerSlot,
    maxPartySize: context.maxPartySize,
    bookingAdvanceDays: context.bookingAdvanceDays,
    minBookingNoticeMinutes: context.minBookingNoticeMinutes,
    cancellationCutoffMinutes: context.cancellationCutoffMinutes,
    blackoutReason: blackout?.reason ?? null,
    businessHours: businessHoursSummary,
  };

  if (dayDiff < 0) {
    return {
      ...baseDto,
      isBookableDate: false,
      unavailableReason: 'PAST_DATE',
      unavailableMessage: 'Please choose today or an upcoming date.',
      slots: [],
    };
  }

  if (dayDiff > context.bookingAdvanceDays) {
    return {
      ...baseDto,
      isBookableDate: false,
      unavailableReason: 'BEYOND_ADVANCE_WINDOW',
      unavailableMessage: `Online reservations open up to ${String(context.bookingAdvanceDays)} days in advance.`,
      slots: [],
    };
  }

  if (blackout?.reservationsBlocked) {
    const reasonText = blackout.reason ? ` (${blackout.reason})` : '';
    return {
      ...baseDto,
      isBookableDate: false,
      unavailableReason: 'BLACKOUT_DATE',
      unavailableMessage: `Reservations are unavailable on ${date}${reasonText}.`,
      slots: [],
    };
  }

  if (!hours || !hours.isOpen) {
    const dayName = DAY_OF_WEEK_LABELS[dayOfWeek] ?? 'this day';
    return {
      ...baseDto,
      isBookableDate: false,
      unavailableReason: 'CLOSED_DAY',
      unavailableMessage: `The cafe is closed on ${dayName}.`,
      slots: [],
    };
  }

  const slotTimes = generateSlotTimesForHours(
    hours,
    context.slotIntervalMinutes,
    context.slotDurationMinutes,
  );

  const earliestAllowedMs =
    now.getTime() + context.minBookingNoticeMinutes * 60_000;

  const slots: ReservationSlotDto[] = slotTimes.map((slotTime) => {
    const usedCovers = usedCoversBySlot.get(slotTime) ?? 0;
    const remainingCovers = Math.max(0, context.maxCoversPerSlot - usedCovers);
    const slotStartMs = zonedDateTimeToUtc(
      date,
      slotTime,
      context.timezone,
    ).getTime();

    let available = true;
    let unavailableReason: ReservationSlotDto['unavailableReason'] = null;

    if (slotStartMs < earliestAllowedMs) {
      available = false;
      unavailableReason = 'NOTICE_CUTOFF';
    } else if (remainingCovers === 0) {
      available = false;
      unavailableReason = 'FULL';
    } else if (remainingCovers < partySize) {
      available = false;
      unavailableReason = 'INSUFFICIENT_CAPACITY';
    }

    return {
      slotTime,
      label: formatTime12h(slotTime),
      remainingCovers,
      maxCovers: context.maxCoversPerSlot,
      available,
      unavailableReason,
    };
  });

  return {
    ...baseDto,
    isBookableDate: true,
    unavailableReason: null,
    unavailableMessage: null,
    slots,
  };
}

function mapReservationToPublicDto(params: {
  confirmationCode: string;
  trackingToken: string;
  reservationDate: string;
  slotTime: string;
  durationMinutes: number;
  partySize: number;
  customerName: string;
  status: ReservationStatus;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  timezone: string;
  cancellationCutoffMinutes: number;
  now: Date;
}): PublicReservationTrackingDto {
  const eligibility = computeCancellationEligibility({
    status: params.status,
    reservationDate: params.reservationDate,
    slotTime: params.slotTime,
    timezone: params.timezone,
    cancellationCutoffMinutes: params.cancellationCutoffMinutes,
    now: params.now,
  });

  return {
    confirmationCode: params.confirmationCode,
    trackingToken: params.trackingToken,
    reservationDate: params.reservationDate,
    slotTime: params.slotTime,
    durationMinutes: params.durationMinutes,
    partySize: params.partySize,
    customerName: params.customerName,
    status: params.status,
    timezone: params.timezone,
    cancellationCutoffMinutes: params.cancellationCutoffMinutes,
    canCancel: eligibility.canCancel,
    cancellationBlockedReason: eligibility.cancellationBlockedReason,
    cancelledAt: params.cancelledAt ? params.cancelledAt.toISOString() : null,
    createdAt: params.createdAt.toISOString(),
    updatedAt: params.updatedAt.toISOString(),
  };
}

function buildHoursMap(
  rows: readonly {
    dayOfWeek: number;
    isOpen: boolean;
    openTime: string;
    closeTime: string;
  }[],
): BusinessHoursEntryDto[] {
  const byDay = new Map<number, BusinessHoursEntryDto>();
  for (const fallback of PROVISIONAL_PUBLIC_SETTINGS.businessHours) {
    byDay.set(fallback.dayOfWeek, { ...fallback });
  }
  for (const row of rows) {
    byDay.set(row.dayOfWeek, {
      dayOfWeek: row.dayOfWeek,
      isOpen: row.isOpen,
      openTime: row.openTime,
      closeTime: row.closeTime,
    });
  }
  return Array.from(byDay.values()).sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

export interface ProvisionalReservationRepositoryOptions {
  settings?: PublicCafeSettingsDto;
  maxCoversPerSlot?: number;
}

export class ProvisionalReservationRepository
  implements ReservationRepository
{
  private settings: PublicCafeSettingsDto;
  private maxCoversPerSlot: number;
  private readonly reservationsByToken = new Map<
    string,
    StoredProvisionalReservation
  >();
  private readonly reservationsByCode = new Map<
    string,
    StoredProvisionalReservation
  >();
  private readonly idempotencyMap = new Map<
    string,
    { trackingToken: string; fingerprint: string }
  >();
  private readonly slotMutexQueues = new Map<string, Promise<void>>();

  constructor(options: ProvisionalReservationRepositoryOptions = {}) {
    this.settings = options.settings ?? PROVISIONAL_PUBLIC_SETTINGS;
    this.maxCoversPerSlot = options.maxCoversPerSlot ?? 24;

    const seeded: StoredProvisionalReservation[] = [
      {
        id: '00000000-0000-4000-8000-000000000901',
        confirmationCode: 'RES-DEV001',
        trackingToken: 'seed-track-res-confirmed-0000000000001',
        idempotencyKey: null,
        fingerprint: 'seed-res-1',
        reservationDate: '2026-12-20',
        slotTime: '18:00',
        durationMinutes: 90,
        partySize: 4,
        customerName: 'Synthetic Guest Three',
        customerPhone: '+910000000003',
        specialRequests: 'Window table if available',
        status: 'CONFIRMED',
        cancelledAt: null,
        createdAt: new Date('2026-12-14T10:00:00.000Z'),
        updatedAt: new Date('2026-12-14T10:00:00.000Z'),
      },
      {
        id: '00000000-0000-4000-8000-000000000902',
        confirmationCode: 'RES-DEV002',
        trackingToken: 'seed-track-res-seated-0000000000000002',
        idempotencyKey: null,
        fingerprint: 'seed-res-2',
        reservationDate: '2026-12-20',
        slotTime: '18:00',
        durationMinutes: 90,
        partySize: 2,
        customerName: 'Synthetic Guest Four',
        customerPhone: '+910000000004',
        specialRequests: null,
        status: 'SEATED',
        cancelledAt: null,
        createdAt: new Date('2026-12-14T10:05:00.000Z'),
        updatedAt: new Date('2026-12-14T10:05:00.000Z'),
      },
      {
        id: '00000000-0000-4000-8000-000000000903',
        confirmationCode: 'RES-DEV003',
        trackingToken: 'seed-track-res-cancelled-0000000000003',
        idempotencyKey: null,
        fingerprint: 'seed-res-3',
        reservationDate: '2026-12-20',
        slotTime: '18:00',
        durationMinutes: 90,
        partySize: 6,
        customerName: 'Synthetic Guest Five',
        customerPhone: '+910000000005',
        specialRequests: null,
        status: 'CANCELLED',
        cancelledAt: new Date('2026-12-14T12:00:00.000Z'),
        createdAt: new Date('2026-12-14T10:10:00.000Z'),
        updatedAt: new Date('2026-12-14T12:00:00.000Z'),
      },
    ];

    for (const item of seeded) {
      this.reservationsByToken.set(item.trackingToken, item);
      this.reservationsByCode.set(item.confirmationCode, item);
    }
  }

  setSettings(
    settings: PublicCafeSettingsDto,
    maxCoversPerSlot?: number,
  ): void {
    this.settings = settings;
    if (maxCoversPerSlot !== undefined) {
      this.maxCoversPerSlot = maxCoversPerSlot;
    }
  }

  private getPolicyContext(): ReservationPolicyContext {
    return {
      timezone: this.settings.timezone,
      slotIntervalMinutes: this.settings.slotIntervalMinutes,
      slotDurationMinutes: this.settings.slotDurationMinutes,
      maxCoversPerSlot: this.maxCoversPerSlot,
      maxPartySize: this.settings.maxPartySize,
      bookingAdvanceDays: this.settings.bookingAdvanceDays,
      minBookingNoticeMinutes: this.settings.minBookingNoticeMinutes,
      cancellationCutoffMinutes: this.settings.cancellationCutoffMinutes,
      businessHours: this.settings.businessHours,
      blackouts: this.settings.upcomingBlackouts,
    };
  }

  private computeUsedCoversMap(date: string): Map<string, number> {
    const used = new Map<string, number>();
    for (const row of this.reservationsByToken.values()) {
      if (
        row.reservationDate === date &&
        ACTIVE_RESERVATION_STATUSES.includes(row.status)
      ) {
        used.set(row.slotTime, (used.get(row.slotTime) ?? 0) + row.partySize);
      }
    }
    return used;
  }

  private async withSlotLock<T>(
    date: string,
    slotTime: string,
    fn: () => Promise<T> | T,
  ): Promise<T> {
    const lockKey = `${date}::${slotTime}`;
    const previous = this.slotMutexQueues.get(lockKey) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.slotMutexQueues.set(
      lockKey,
      previous.then(() => next),
    );
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  getAvailability(
    query: GetAvailabilityQuery,
    now: Date,
  ): Promise<ReservationAvailabilityDto> {
    const context = this.getPolicyContext();
    const usedCoversBySlot = this.computeUsedCoversMap(query.date);
    return Promise.resolve(
      computeReservationAvailability({
        context,
        date: query.date,
        partySize: query.partySize,
        usedCoversBySlot,
        now,
      }),
    );
  }

  createReservation(
    command: CreateReservationCommand,
  ): Promise<CreateReservationResult> {
    const { input, normalizedPhone, now } = command;

    return this.withSlotLock(input.reservationDate, input.slotTime, () => {
      const context = this.getPolicyContext();
      const specialRequests = input.specialRequests?.trim() || null;
      const fingerprint = buildReservationRequestFingerprint({
        reservationDate: input.reservationDate,
        slotTime: input.slotTime,
        partySize: input.partySize,
        customerName: input.customerName.trim(),
        customerPhone: normalizedPhone,
        specialRequests,
      });

      const existingIdem = this.idempotencyMap.get(input.idempotencyKey);
      if (existingIdem) {
        if (existingIdem.fingerprint !== fingerprint) {
          throw new HttpError(
            409,
            'CONFLICT',
            'This submission key was already used for a different reservation.',
          );
        }
        const existingRow = this.reservationsByToken.get(
          existingIdem.trackingToken,
        );
        if (existingRow) {
          return {
            reservation: mapReservationToPublicDto({
              ...existingRow,
              timezone: context.timezone,
              cancellationCutoffMinutes: context.cancellationCutoffMinutes,
              now,
            }),
            created: false,
          };
        }
      }

      const usedCoversBySlot = this.computeUsedCoversMap(input.reservationDate);
      const availability = computeReservationAvailability({
        context,
        date: input.reservationDate,
        partySize: input.partySize,
        usedCoversBySlot,
        now,
      });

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
          `Reservations require at least ${String(context.minBookingNoticeMinutes)} minutes advance notice.`,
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

      let confirmationCode = generateReservationConfirmationCode();
      while (this.reservationsByCode.has(confirmationCode)) {
        confirmationCode = generateReservationConfirmationCode();
      }
      const trackingToken = generateTrackingToken();

      const stored: StoredProvisionalReservation = {
        id: randomUUID(),
        confirmationCode,
        trackingToken,
        idempotencyKey: input.idempotencyKey,
        fingerprint,
        reservationDate: input.reservationDate,
        slotTime: input.slotTime,
        durationMinutes: context.slotDurationMinutes,
        partySize: input.partySize,
        customerName: input.customerName.trim(),
        customerPhone: normalizedPhone,
        specialRequests,
        status: 'CONFIRMED',
        cancelledAt: null,
        createdAt: now,
        updatedAt: now,
      };

      this.reservationsByToken.set(trackingToken, stored);
      this.reservationsByCode.set(confirmationCode, stored);
      this.idempotencyMap.set(input.idempotencyKey, {
        trackingToken,
        fingerprint,
      });

      return {
        reservation: mapReservationToPublicDto({
          ...stored,
          timezone: context.timezone,
          cancellationCutoffMinutes: context.cancellationCutoffMinutes,
          now,
        }),
        created: true,
      };
    });
  }

  findPublicReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null> {
    const found = this.reservationsByToken.get(trackingToken);
    if (!found) {
      return Promise.resolve(null);
    }

    return Promise.resolve(
      mapReservationToPublicDto({
        ...found,
        timezone: this.settings.timezone,
        cancellationCutoffMinutes: this.settings.cancellationCutoffMinutes,
        now,
      }),
    );
  }

  findReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null> {
    const normalizedCode = normalizeTrackCode(confirmationCode);
    const found = this.reservationsByCode.get(normalizedCode);
    if (!found || !phonesMatch(found.customerPhone, phone)) {
      return Promise.resolve(null);
    }

    return Promise.resolve(
      mapReservationToPublicDto({
        ...found,
        timezone: this.settings.timezone,
        cancellationCutoffMinutes: this.settings.cancellationCutoffMinutes,
        now,
      }),
    );
  }

  async cancelReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const found = this.reservationsByToken.get(trackingToken);
    if (!found) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.cancelStoredReservation(found, now);
  }

  async cancelReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const normalizedCode = normalizeTrackCode(confirmationCode);
    const found = this.reservationsByCode.get(normalizedCode);
    if (!found || !phonesMatch(found.customerPhone, phone)) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.cancelStoredReservation(found, now);
  }

  private async cancelStoredReservation(
    found: StoredProvisionalReservation,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    return this.withSlotLock(found.reservationDate, found.slotTime, () => {
      const eligibility = computeCancellationEligibility({
        status: found.status,
        reservationDate: found.reservationDate,
        slotTime: found.slotTime,
        timezone: this.settings.timezone,
        cancellationCutoffMinutes: this.settings.cancellationCutoffMinutes,
        now,
      });

      if (!eligibility.canCancel) {
        throw new HttpError(
          409,
          'CONFLICT',
          eligibility.cancellationBlockedReason ??
            'This reservation cannot be cancelled online.',
        );
      }

      found.status = 'CANCELLED';
      found.cancelledAt = now;
      found.updatedAt = now;

      return mapReservationToPublicDto({
        ...found,
        timezone: this.settings.timezone,
        cancellationCutoffMinutes: this.settings.cancellationCutoffMinutes,
        now,
      });
    });
  }
}

export class PrismaReservationRepository implements ReservationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private async loadPolicyContext(
    tx: Pick<
      PrismaClient,
      'cafeSettings' | 'businessHours' | 'blackoutDate'
    >,
    targetDateUtc: Date,
  ): Promise<ReservationPolicyContext> {
    const [settingsRow, hoursRows, blackoutRow] = await Promise.all([
      tx.cafeSettings.findUnique({ where: { id: 1 } }),
      tx.businessHours.findMany({ orderBy: { dayOfWeek: 'asc' } }),
      tx.blackoutDate.findUnique({ where: { date: targetDateUtc } }),
    ]);

    return {
      timezone: settingsRow?.timezone || DEFAULT_TIMEZONE,
      slotIntervalMinutes:
        settingsRow?.slotIntervalMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.slotIntervalMinutes,
      slotDurationMinutes:
        settingsRow?.slotDurationMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.slotDurationMinutes,
      maxCoversPerSlot: settingsRow?.maxCoversPerSlot ?? 24,
      maxPartySize:
        settingsRow?.maxPartySize ?? PROVISIONAL_PUBLIC_SETTINGS.maxPartySize,
      bookingAdvanceDays:
        settingsRow?.bookingAdvanceDays ??
        PROVISIONAL_PUBLIC_SETTINGS.bookingAdvanceDays,
      minBookingNoticeMinutes:
        settingsRow?.minBookingNoticeMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.minBookingNoticeMinutes,
      cancellationCutoffMinutes:
        settingsRow?.cancellationCutoffMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.cancellationCutoffMinutes,
      businessHours: buildHoursMap(hoursRows),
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
    };
  }

  private async loadUsedCoversMap(
    tx: Pick<PrismaClient, 'reservation'>,
    targetDateUtc: Date,
  ): Promise<Map<string, number>> {
    const grouped = await tx.reservation.groupBy({
      by: ['slotTime'],
      where: {
        reservationDate: targetDateUtc,
        status: { in: [...ACTIVE_RESERVATION_STATUSES] },
      },
      _sum: {
        partySize: true,
      },
    });

    const used = new Map<string, number>();
    for (const row of grouped) {
      used.set(row.slotTime, row._sum.partySize ?? 0);
    }
    return used;
  }

  async getAvailability(
    query: GetAvailabilityQuery,
    now: Date,
  ): Promise<ReservationAvailabilityDto> {
    const targetDateUtc = parseDateOnlyUtc(query.date);
    const [context, usedCoversBySlot] = await Promise.all([
      this.loadPolicyContext(this.prisma, targetDateUtc),
      this.loadUsedCoversMap(this.prisma, targetDateUtc),
    ]);

    return computeReservationAvailability({
      context,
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
    const targetDateUtc = parseDateOnlyUtc(input.reservationDate);
    const { dateKey, slotKey } = toAdvisoryLockKeys(
      input.reservationDate,
      input.slotTime,
    );
    const trimmedName = input.customerName.trim();
    const specialRequests = input.specialRequests?.trim() || null;

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Acquire transaction-scoped advisory lock on (reservationDate, slotTime)
        // before any capacity read so concurrent requests serialize cleanly.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${dateKey}::int4, ${slotKey}::int4)`;

        const existingByIdem = await tx.reservation.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });

        const context = await this.loadPolicyContext(tx, targetDateUtc);

        if (existingByIdem) {
          const existingDate = formatDateOnlyUtc(existingByIdem.reservationDate);
          if (
            existingDate !== input.reservationDate ||
            existingByIdem.slotTime !== input.slotTime ||
            existingByIdem.partySize !== input.partySize ||
            existingByIdem.customerPhone !== normalizedPhone ||
            existingByIdem.customerName !== trimmedName
          ) {
            throw new HttpError(
              409,
              'CONFLICT',
              'This submission key was already used for a different reservation.',
            );
          }

          return {
            reservation: mapReservationToPublicDto({
              confirmationCode: existingByIdem.confirmationCode,
              trackingToken: existingByIdem.trackingToken,
              reservationDate: existingDate,
              slotTime: existingByIdem.slotTime,
              durationMinutes: existingByIdem.durationMinutes,
              partySize: existingByIdem.partySize,
              customerName: existingByIdem.customerName,
              status: existingByIdem.status,
              cancelledAt: existingByIdem.cancelledAt,
              createdAt: existingByIdem.createdAt,
              updatedAt: existingByIdem.updatedAt,
              timezone: context.timezone,
              cancellationCutoffMinutes: context.cancellationCutoffMinutes,
              now,
            }),
            created: false,
          };
        }

        const usedCoversBySlot = await this.loadUsedCoversMap(
          tx,
          targetDateUtc,
        );
        const availability = computeReservationAvailability({
          context,
          date: input.reservationDate,
          partySize: input.partySize,
          usedCoversBySlot,
          now,
        });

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
            `Reservations require at least ${String(context.minBookingNoticeMinutes)} minutes advance notice.`,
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

        let confirmationCode = generateReservationConfirmationCode();
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const collision = await tx.reservation.findUnique({
            where: { confirmationCode },
            select: { id: true },
          });
          if (!collision) {
            break;
          }
          confirmationCode = generateReservationConfirmationCode();
        }

        const created = await tx.reservation.create({
          data: {
            confirmationCode,
            trackingToken: generateTrackingToken(),
            idempotencyKey: input.idempotencyKey,
            reservationDate: targetDateUtc,
            slotTime: input.slotTime,
            durationMinutes: context.slotDurationMinutes,
            partySize: input.partySize,
            customerName: trimmedName,
            customerPhone: normalizedPhone,
            specialRequests,
            status: 'CONFIRMED',
          },
        });

        return {
          reservation: mapReservationToPublicDto({
            confirmationCode: created.confirmationCode,
            trackingToken: created.trackingToken,
            reservationDate: formatDateOnlyUtc(created.reservationDate),
            slotTime: created.slotTime,
            durationMinutes: created.durationMinutes,
            partySize: created.partySize,
            customerName: created.customerName,
            status: created.status,
            cancelledAt: created.cancelledAt,
            createdAt: created.createdAt,
            updatedAt: created.updatedAt,
            timezone: context.timezone,
            cancellationCutoffMinutes: context.cancellationCutoffMinutes,
            now,
          }),
          created: true,
        };
      }, { timeout: 45000, maxWait: 20000 });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.reservation.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (existing) {
          const existingDate = formatDateOnlyUtc(existing.reservationDate);
          if (
            existingDate !== input.reservationDate ||
            existing.slotTime !== input.slotTime ||
            existing.partySize !== input.partySize ||
            existing.customerPhone !== normalizedPhone ||
            existing.customerName !== trimmedName
          ) {
            throw new HttpError(
              409,
              'CONFLICT',
              'This submission key was already used for a different reservation.',
            );
          }

          const settingsRow = await this.prisma.cafeSettings.findUnique({
            where: { id: 1 },
          });
          return {
            reservation: mapReservationToPublicDto({
              confirmationCode: existing.confirmationCode,
              trackingToken: existing.trackingToken,
              reservationDate: existingDate,
              slotTime: existing.slotTime,
              durationMinutes: existing.durationMinutes,
              partySize: existing.partySize,
              customerName: existing.customerName,
              status: existing.status,
              cancelledAt: existing.cancelledAt,
              createdAt: existing.createdAt,
              updatedAt: existing.updatedAt,
              timezone: settingsRow?.timezone || DEFAULT_TIMEZONE,
              cancellationCutoffMinutes:
                settingsRow?.cancellationCutoffMinutes ??
                PROVISIONAL_PUBLIC_SETTINGS.cancellationCutoffMinutes,
              now,
            }),
            created: false,
          };
        }
      }
      throw error;
    }
  }

  async findPublicReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null> {
    const [row, settingsRow] = await Promise.all([
      this.prisma.reservation.findUnique({
        where: { trackingToken },
      }),
      this.prisma.cafeSettings.findUnique({ where: { id: 1 } }),
    ]);

    if (!row) {
      return null;
    }

    return mapReservationToPublicDto({
      confirmationCode: row.confirmationCode,
      trackingToken: row.trackingToken,
      reservationDate: formatDateOnlyUtc(row.reservationDate),
      slotTime: row.slotTime,
      durationMinutes: row.durationMinutes,
      partySize: row.partySize,
      customerName: row.customerName,
      status: row.status,
      cancelledAt: row.cancelledAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      timezone: settingsRow?.timezone || DEFAULT_TIMEZONE,
      cancellationCutoffMinutes:
        settingsRow?.cancellationCutoffMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.cancellationCutoffMinutes,
      now,
    });
  }

  async findReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto | null> {
    const normalizedCode = normalizeTrackCode(confirmationCode);
    const [row, settingsRow] = await Promise.all([
      this.prisma.reservation.findUnique({
        where: { confirmationCode: normalizedCode },
      }),
      this.prisma.cafeSettings.findUnique({ where: { id: 1 } }),
    ]);

    if (!row || !phonesMatch(row.customerPhone, phone)) {
      return null;
    }

    return mapReservationToPublicDto({
      confirmationCode: row.confirmationCode,
      trackingToken: row.trackingToken,
      reservationDate: formatDateOnlyUtc(row.reservationDate),
      slotTime: row.slotTime,
      durationMinutes: row.durationMinutes,
      partySize: row.partySize,
      customerName: row.customerName,
      status: row.status,
      cancelledAt: row.cancelledAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      timezone: settingsRow?.timezone || DEFAULT_TIMEZONE,
      cancellationCutoffMinutes:
        settingsRow?.cancellationCutoffMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.cancellationCutoffMinutes,
      now,
    });
  }

  async cancelReservationByToken(
    trackingToken: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const initial = await this.prisma.reservation.findUnique({
      where: { trackingToken },
      select: { reservationDate: true, slotTime: true },
    });

    if (!initial) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.cancelPrismaReservationWithLock(
      { trackingToken },
      initial.reservationDate,
      initial.slotTime,
      null,
      now,
    );
  }

  async cancelReservationByCodeAndPhone(
    confirmationCode: string,
    phone: string,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const normalizedCode = normalizeTrackCode(confirmationCode);
    const initial = await this.prisma.reservation.findUnique({
      where: { confirmationCode: normalizedCode },
      select: {
        reservationDate: true,
        slotTime: true,
        customerPhone: true,
      },
    });

    if (!initial || !phonesMatch(initial.customerPhone, phone)) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.cancelPrismaReservationWithLock(
      { confirmationCode: normalizedCode },
      initial.reservationDate,
      initial.slotTime,
      phone,
      now,
    );
  }

  private async cancelPrismaReservationWithLock(
    where: { trackingToken: string } | { confirmationCode: string },
    reservationDateValue: Date,
    slotTime: string,
    phoneToVerify: string | null,
    now: Date,
  ): Promise<PublicReservationTrackingDto> {
    const initialDateStr = formatDateOnlyUtc(reservationDateValue);
    const { dateKey, slotKey } = toAdvisoryLockKeys(initialDateStr, slotTime);

    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${dateKey}::int4, ${slotKey}::int4)`;

      const [row, settingsRow] = await Promise.all([
        tx.reservation.findUnique({ where }),
        tx.cafeSettings.findUnique({ where: { id: 1 } }),
      ]);

      if (!row || (phoneToVerify && !phonesMatch(row.customerPhone, phoneToVerify))) {
        throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
      }

      const timezone = settingsRow?.timezone || DEFAULT_TIMEZONE;
      const cancellationCutoffMinutes =
        settingsRow?.cancellationCutoffMinutes ??
        PROVISIONAL_PUBLIC_SETTINGS.cancellationCutoffMinutes;
      const reservationDate = formatDateOnlyUtc(row.reservationDate);

      const eligibility = computeCancellationEligibility({
        status: row.status,
        reservationDate,
        slotTime: row.slotTime,
        timezone,
        cancellationCutoffMinutes,
        now,
      });

      if (!eligibility.canCancel) {
        throw new HttpError(
          409,
          'CONFLICT',
          eligibility.cancellationBlockedReason ??
            'This reservation cannot be cancelled online.',
        );
      }

      const updated = await tx.reservation.update({
        where: { id: row.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
        },
      });

      return mapReservationToPublicDto({
        confirmationCode: updated.confirmationCode,
        trackingToken: updated.trackingToken,
        reservationDate: formatDateOnlyUtc(updated.reservationDate),
        slotTime: updated.slotTime,
        durationMinutes: updated.durationMinutes,
        partySize: updated.partySize,
        customerName: updated.customerName,
        status: updated.status,
        cancelledAt: updated.cancelledAt,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
        timezone,
        cancellationCutoffMinutes,
        now,
      });
    });
  }
}
