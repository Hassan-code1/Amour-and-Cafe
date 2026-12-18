import { z } from 'zod';
import { createApiResponseSchema } from './api.js';
import { ReservationStatusSchema } from './enums.js';
import {
  IDEMPOTENCY_KEY_REGEX,
  normalizeCustomerPhone,
} from './orders.js';
import {
  HHMM_TIME_REGEX,
  YYYY_MM_DD_DATE_REGEX,
} from './public.js';

export const RESERVATION_CONFIRMATION_CODE_REGEX = /^RES-[A-Z0-9]{6}$/;

export function isValidCalendarDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const ReservationAvailabilityQuerySchema = z.object({
  date: z
    .string()
    .trim()
    .regex(YYYY_MM_DD_DATE_REGEX, 'Please choose a valid date (YYYY-MM-DD)')
    .refine(isValidCalendarDateString, {
      error: 'Please choose a valid calendar date',
    }),
  partySize: z.coerce
    .number()
    .int('Party size must be a whole number')
    .min(1, 'Party size must be at least 1 guest')
    .max(50, 'Party size exceeds online reservation limit'),
});
export type ReservationAvailabilityQueryDto = z.infer<
  typeof ReservationAvailabilityQuerySchema
>;

export const ReservationSlotUnavailableReasonSchema = z.enum([
  'FULL',
  'INSUFFICIENT_CAPACITY',
  'NOTICE_CUTOFF',
]);
export type ReservationSlotUnavailableReason = z.infer<
  typeof ReservationSlotUnavailableReasonSchema
>;

export const ReservationSlotSchema = z.object({
  slotTime: z.string().regex(HHMM_TIME_REGEX),
  label: z.string().min(1),
  remainingCovers: z.number().int().nonnegative(),
  maxCovers: z.number().int().positive(),
  available: z.boolean(),
  unavailableReason: ReservationSlotUnavailableReasonSchema.nullable(),
});
export type ReservationSlotDto = z.infer<typeof ReservationSlotSchema>;

export const ReservationDateUnavailableReasonSchema = z.enum([
  'PAST_DATE',
  'BEYOND_ADVANCE_WINDOW',
  'CLOSED_DAY',
  'BLACKOUT_DATE',
]);
export type ReservationDateUnavailableReason = z.infer<
  typeof ReservationDateUnavailableReasonSchema
>;

export const ReservationBusinessHoursSummarySchema = z.object({
  isOpen: z.boolean(),
  openTime: z.string().regex(HHMM_TIME_REGEX),
  closeTime: z.string().regex(HHMM_TIME_REGEX),
});
export type ReservationBusinessHoursSummaryDto = z.infer<
  typeof ReservationBusinessHoursSummarySchema
>;

export const ReservationAvailabilitySchema = z.object({
  date: z.string().regex(YYYY_MM_DD_DATE_REGEX),
  partySize: z.number().int().positive(),
  timezone: z.string().min(1),
  slotIntervalMinutes: z.number().int().positive(),
  slotDurationMinutes: z.number().int().positive(),
  maxCoversPerSlot: z.number().int().positive(),
  maxPartySize: z.number().int().positive(),
  bookingAdvanceDays: z.number().int().nonnegative(),
  minBookingNoticeMinutes: z.number().int().nonnegative(),
  cancellationCutoffMinutes: z.number().int().nonnegative(),
  isBookableDate: z.boolean(),
  unavailableReason: ReservationDateUnavailableReasonSchema.nullable(),
  unavailableMessage: z.string().nullable(),
  blackoutReason: z.string().nullable(),
  businessHours: ReservationBusinessHoursSummarySchema.nullable(),
  slots: z.array(ReservationSlotSchema),
});
export type ReservationAvailabilityDto = z.infer<
  typeof ReservationAvailabilitySchema
>;

export const ReservationAvailabilityResponseSchema = createApiResponseSchema(
  ReservationAvailabilitySchema,
);
export type ReservationAvailabilityResponseDto = z.infer<
  typeof ReservationAvailabilityResponseSchema
>;

export const CreateReservationRequestSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .regex(
      IDEMPOTENCY_KEY_REGEX,
      'Idempotency key must be 16-128 URL-safe characters',
    ),
  reservationDate: z
    .string()
    .trim()
    .regex(YYYY_MM_DD_DATE_REGEX, 'Please choose a valid date (YYYY-MM-DD)')
    .refine(isValidCalendarDateString, {
      error: 'Please choose a valid calendar date',
    }),
  slotTime: z
    .string()
    .trim()
    .regex(HHMM_TIME_REGEX, 'Please select a valid time slot (HH:mm)'),
  partySize: z
    .number()
    .int('Party size must be a whole number')
    .min(1, 'Party size must be at least 1 guest')
    .max(50, 'Party size exceeds online reservation limit'),
  customerName: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters)')
    .max(80, 'Name must be 80 characters or fewer'),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid mobile number')
    .max(24, 'Phone number is too long')
    .refine((value) => normalizeCustomerPhone(value) !== null, {
      error:
        'Please enter a valid 10-digit mobile number or international format (+91...)',
    }),
  specialRequests: z
    .string()
    .trim()
    .max(300, 'Special requests must be 300 characters or fewer')
    .optional()
    .nullable(),
});
export type CreateReservationRequestDto = z.infer<
  typeof CreateReservationRequestSchema
>;

/**
 * Public reservation confirmation & tracking payload intentionally omits
 * customerPhone and staff-restricted specialRequests.
 */
export const PublicReservationTrackingSchema = z.object({
  confirmationCode: z.string().min(1),
  trackingToken: z.string().min(16),
  reservationDate: z.string().regex(YYYY_MM_DD_DATE_REGEX),
  slotTime: z.string().regex(HHMM_TIME_REGEX),
  durationMinutes: z.number().int().positive(),
  partySize: z.number().int().positive(),
  customerName: z.string().min(1),
  status: ReservationStatusSchema,
  timezone: z.string().min(1),
  cancellationCutoffMinutes: z.number().int().nonnegative(),
  canCancel: z.boolean(),
  cancellationBlockedReason: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PublicReservationTrackingDto = z.infer<
  typeof PublicReservationTrackingSchema
>;

export const PublicReservationResponseSchema = createApiResponseSchema(
  PublicReservationTrackingSchema,
);
export type PublicReservationResponseDto = z.infer<
  typeof PublicReservationResponseSchema
>;

export const ReservationConflictDetailsSchema = z.object({
  reason: z.enum([
    'FULL',
    'SLOT_FULL',
    'INSUFFICIENT_CAPACITY',
    'SLOT_UNAVAILABLE',
  ]),
  availability: ReservationAvailabilitySchema,
});
export type ReservationConflictDetailsDto = z.infer<
  typeof ReservationConflictDetailsSchema
>;

export const RESERVATION_STATUS_LABELS: Record<
  z.infer<typeof ReservationStatusSchema>,
  string
> = {
  CONFIRMED: 'Confirmed',
  SEATED: 'Seated',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-Show',
};
