import {
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  hasPlaceholderValues,
  PROVISIONAL_BUSINESS_HOURS,
  PROVISIONAL_PUBLIC_SETTINGS,
  type BusinessHoursEntryDto,
  type CurrencyCode,
  type PublicCafeSettingsDto,
  type UpcomingBlackoutDto,
} from '@cafe/shared';
import type { PrismaClient } from '@prisma/client';
import {
  formatDateOnlyUtc,
  parseDateOnlyUtc,
  toCafeDateString,
} from '../../lib/time.js';

export interface PublicRepository {
  getPublicSettings(now?: Date): Promise<PublicCafeSettingsDto>;
}

export class ProvisionalPublicRepository implements PublicRepository {
  getPublicSettings(): Promise<PublicCafeSettingsDto> {
    return Promise.resolve({
      ...PROVISIONAL_PUBLIC_SETTINGS,
      businessHours: PROVISIONAL_PUBLIC_SETTINGS.businessHours.map((entry) => ({
        ...entry,
      })),
      upcomingBlackouts: PROVISIONAL_PUBLIC_SETTINGS.upcomingBlackouts.map(
        (entry) => ({ ...entry }),
      ),
    });
  }
}

export class PrismaPublicRepository implements PublicRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getPublicSettings(now: Date = new Date()): Promise<PublicCafeSettingsDto> {
    const [settingsRow, hoursRows] = await Promise.all([
      this.prisma.cafeSettings.findUnique({ where: { id: 1 } }),
      this.prisma.businessHours.findMany({
        orderBy: { dayOfWeek: 'asc' },
      }),
    ]);

    const timezone = settingsRow?.timezone || DEFAULT_TIMEZONE;
    const todayCafeDate = parseDateOnlyUtc(toCafeDateString(now, timezone));

    const blackoutRows = await this.prisma.blackoutDate.findMany({
      where: {
        date: { gte: todayCafeDate },
      },
      orderBy: { date: 'asc' },
      take: 10,
    });

    const hoursByDay = new Map<number, BusinessHoursEntryDto>();
    for (const fallback of PROVISIONAL_BUSINESS_HOURS) {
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

    const businessHours = Array.from(hoursByDay.values()).sort(
      (a, b) => a.dayOfWeek - b.dayOfWeek,
    );

    const upcomingBlackouts: UpcomingBlackoutDto[] = blackoutRows.map(
      (row) => ({
        date: formatDateOnlyUtc(row.date),
        reason: row.reason,
        ordersBlocked: row.ordersBlocked,
        reservationsBlocked: row.reservationsBlocked,
      }),
    );

    if (!settingsRow) {
      return {
        ...PROVISIONAL_PUBLIC_SETTINGS,
        businessHours,
        upcomingBlackouts,
        isProvisional: true,
      };
    }

    const currency: CurrencyCode =
      settingsRow.currency === 'INR' ? 'INR' : DEFAULT_CURRENCY;

    const isProvisional =
      hoursRows.length < 7 ||
      hasPlaceholderValues({
        cafeName: settingsRow.cafeName,
        tagline: settingsRow.tagline,
        storyCopy: settingsRow.storyCopy,
        address: settingsRow.address,
        phone: settingsRow.phone,
        email: settingsRow.email,
      });

    return {
      cafeName: settingsRow.cafeName,
      tagline: settingsRow.tagline,
      storyCopy: settingsRow.storyCopy,
      address: settingsRow.address,
      phone: settingsRow.phone,
      email: settingsRow.email,
      mapUrl: settingsRow.mapUrl,
      timezone: settingsRow.timezone,
      currency,
      taxRateBps: settingsRow.taxRateBps,
      pricesIncludeTax: settingsRow.pricesIncludeTax,
      pickupEnabled: settingsRow.pickupEnabled,
      dineInEnabled: settingsRow.dineInEnabled,
      pickupLeadTimeMinutes: settingsRow.pickupLeadTimeMinutes,
      slotIntervalMinutes: settingsRow.slotIntervalMinutes,
      slotDurationMinutes: settingsRow.slotDurationMinutes,
      maxPartySize: settingsRow.maxPartySize,
      bookingAdvanceDays: settingsRow.bookingAdvanceDays,
      minBookingNoticeMinutes: settingsRow.minBookingNoticeMinutes,
      cancellationCutoffMinutes: settingsRow.cancellationCutoffMinutes,
      businessHours,
      upcomingBlackouts,
      isProvisional,
    };
  }
}
