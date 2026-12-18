import { z } from 'zod';
import { createApiResponseSchema } from './api.js';
import {
  CurrencyCodeSchema,
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
} from './enums.js';

export const HHMM_TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const YYYY_MM_DD_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const BusinessHoursEntrySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  isOpen: z.boolean(),
  openTime: z.string().regex(HHMM_TIME_REGEX, 'Expected HH:mm time'),
  closeTime: z.string().regex(HHMM_TIME_REGEX, 'Expected HH:mm time'),
});
export type BusinessHoursEntryDto = z.infer<typeof BusinessHoursEntrySchema>;

export const UpcomingBlackoutSchema = z.object({
  date: z.string().regex(YYYY_MM_DD_DATE_REGEX, 'Expected YYYY-MM-DD date'),
  reason: z.string().nullable(),
  ordersBlocked: z.boolean(),
  reservationsBlocked: z.boolean(),
});
export type UpcomingBlackoutDto = z.infer<typeof UpcomingBlackoutSchema>;

export const PublicCafeSettingsSchema = z.object({
  cafeName: z.string().min(1),
  tagline: z.string(),
  storyCopy: z.string(),
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  mapUrl: z.url().nullable(),
  timezone: z.string().min(1),
  currency: CurrencyCodeSchema,
  taxRateBps: z.number().int().nonnegative(),
  pricesIncludeTax: z.boolean(),
  pickupEnabled: z.boolean(),
  dineInEnabled: z.boolean(),
  pickupLeadTimeMinutes: z.number().int().nonnegative(),
  slotIntervalMinutes: z.number().int().positive(),
  slotDurationMinutes: z.number().int().positive(),
  maxPartySize: z.number().int().positive(),
  bookingAdvanceDays: z.number().int().nonnegative(),
  minBookingNoticeMinutes: z.number().int().nonnegative(),
  cancellationCutoffMinutes: z.number().int().nonnegative(),
  businessHours: z.array(BusinessHoursEntrySchema).length(7),
  upcomingBlackouts: z.array(UpcomingBlackoutSchema),
  isProvisional: z.boolean(),
});
export type PublicCafeSettingsDto = z.infer<typeof PublicCafeSettingsSchema>;

export const PublicSettingsResponseSchema = createApiResponseSchema(
  PublicCafeSettingsSchema,
);
export type PublicSettingsResponseDto = z.infer<
  typeof PublicSettingsResponseSchema
>;

export const PROVISIONAL_BUSINESS_HOURS: readonly BusinessHoursEntryDto[] = [
  { dayOfWeek: 0, isOpen: true, openTime: '08:00', closeTime: '22:00' },
  { dayOfWeek: 1, isOpen: true, openTime: '08:00', closeTime: '22:00' },
  { dayOfWeek: 2, isOpen: true, openTime: '08:00', closeTime: '22:00' },
  { dayOfWeek: 3, isOpen: true, openTime: '08:00', closeTime: '22:00' },
  { dayOfWeek: 4, isOpen: true, openTime: '08:00', closeTime: '22:00' },
  { dayOfWeek: 5, isOpen: true, openTime: '08:00', closeTime: '22:00' },
  { dayOfWeek: 6, isOpen: true, openTime: '08:00', closeTime: '22:00' },
];

export const PROVISIONAL_PUBLIC_SETTINGS: PublicCafeSettingsDto = {
  cafeName: 'Amour and Cafe',
  tagline: 'Slow mornings, thoughtful coffee, and warm table company.',
  storyCopy:
    'A sunlit neighbourhood coffee house at the IIIT Kota campus in Ranpur—shaped for unhurried espresso, comforting plates, and conversations that linger.',
  address:
    'IIIT Kota Campus, SPL-269, RIICO Industrial Area, Kuber Extension, Ranpur, Kota, Rajasthan 325003',
  phone: '+91 6375019785',
  email: 'hello@amourandcafe.in',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=25.049804,75.832979',
  timezone: DEFAULT_TIMEZONE,
  currency: DEFAULT_CURRENCY,
  taxRateBps: 500,
  pricesIncludeTax: true,
  pickupEnabled: true,
  dineInEnabled: true,
  pickupLeadTimeMinutes: 20,
  slotIntervalMinutes: 30,
  slotDurationMinutes: 90,
  maxPartySize: 8,
  bookingAdvanceDays: 14,
  minBookingNoticeMinutes: 60,
  cancellationCutoffMinutes: 120,
  businessHours: [...PROVISIONAL_BUSINESS_HOURS],
  upcomingBlackouts: [],
  isProvisional: false,
};

export const DAY_OF_WEEK_LABELS: readonly string[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const DISPLAY_WEEKDAY_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

export function hasPlaceholderValues(input: {
  cafeName: string;
  tagline: string;
  storyCopy: string;
  address: string;
  phone: string;
  email: string;
}): boolean {
  const fields = [
    input.cafeName,
    input.tagline,
    input.storyCopy,
    input.address,
    input.phone,
    input.email,
  ];
  return (
    fields.some((value) => value.includes('[PLACEHOLDER]')) ||
    input.email.endsWith('.test') ||
    input.phone === '+910000000000'
  );
}

export function formatTime12h(hhmm: string): string {
  const match = HHMM_TIME_REGEX.exec(hhmm);
  if (!match) {
    return hhmm;
  }
  const hour24 = Number(match[1]);
  const minute = match[2] ?? '00';
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12)}:${minute} ${period}`;
}

export interface CafeCurrentStatus {
  dateString: string;
  timeString: string;
  dayOfWeek: number;
  todayHours: BusinessHoursEntryDto | null;
  todayBlackout: UpcomingBlackoutDto | null;
  isOpenNow: boolean;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getCafeNowStatus(
  settings: PublicCafeSettingsDto,
  now: Date = new Date(),
): CafeCurrentStatus {
  const tz = settings.timezone || DEFAULT_TIMEZONE;
  let safeTz = tz;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(now);
  } catch {
    safeTz = DEFAULT_TIMEZONE;
  }

  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = dateParts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = dateParts.find((p) => p.type === 'month')?.value ?? '01';
  const day = dateParts.find((p) => p.type === 'day')?.value ?? '01';
  const dateString = `${year}-${month}-${day}`;

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = timeParts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = timeParts.find((p) => p.type === 'minute')?.value ?? '00';
  const timeString = `${hour}:${minute}`;

  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    weekday: 'short',
  }).format(now);
  const dayOfWeek = WEEKDAY_MAP[weekdayShort] ?? 0;

  const todayHours =
    settings.businessHours.find((entry) => entry.dayOfWeek === dayOfWeek) ?? null;
  const todayBlackout =
    settings.upcomingBlackouts.find((entry) => entry.date === dateString) ?? null;

  const blackoutClosed =
    Boolean(todayBlackout?.ordersBlocked) &&
    Boolean(todayBlackout?.reservationsBlocked);

  let isOpenNow = false;
  if (todayHours && todayHours.isOpen && !blackoutClosed) {
    if (todayHours.openTime <= todayHours.closeTime) {
      isOpenNow =
        timeString >= todayHours.openTime && timeString < todayHours.closeTime;
    } else {
      isOpenNow =
        timeString >= todayHours.openTime || timeString < todayHours.closeTime;
    }
  }

  return {
    dateString,
    timeString,
    dayOfWeek,
    todayHours,
    todayBlackout,
    isOpenNow,
  };
}
