import { z } from 'zod';
import { createApiResponseSchema } from './api.js';
import {
  CurrencyCodeSchema,
  FulfilmentTypeSchema,
  OrderStatusSchema,
  PaymentMethodSchema,
  PaymentStatusSchema,
  ReservationStatusSchema,
  type OrderStatus,
  type ReservationStatus,
} from './enums.js';
import {
  normalizeCustomerPhone,
  PublicOrderItemSnapshotSchema,
} from './orders.js';
import {
  HHMM_TIME_REGEX,
  YYYY_MM_DD_DATE_REGEX,
} from './public.js';

export const TRACK_CODE_REGEX = /^[A-Za-z0-9_-]{4,40}$/;

export const ORDER_CANCELLABLE_STATUSES: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
];

export function normalizeTrackCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function extractPhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

/**
 * Matches two phone numbers safely by comparing normalized E.164 values or
 * trailing 10 digits (so "+91 9876543210", "9876543210", and "+919876543210" match).
 */
export function phonesMatch(storedPhone: string, candidatePhone: string): boolean {
  const normStored = normalizeCustomerPhone(storedPhone);
  const normCandidate = normalizeCustomerPhone(candidatePhone);
  if (normStored && normCandidate && normStored === normCandidate) {
    return true;
  }

  const digitsStored = extractPhoneDigits(storedPhone);
  const digitsCandidate = extractPhoneDigits(candidatePhone);
  if (digitsStored.length === 0 || digitsCandidate.length === 0) {
    return false;
  }
  if (digitsStored === digitsCandidate) {
    return true;
  }
  if (digitsStored.length >= 10 && digitsCandidate.length >= 10) {
    return digitsStored.slice(-10) === digitsCandidate.slice(-10);
  }
  return false;
}

export function getOrderCancellationEligibility(status: OrderStatus): {
  canCancel: boolean;
  cancellationBlockedReason: string | null;
} {
  switch (status) {
    case 'PENDING':
    case 'CONFIRMED':
      return {
        canCancel: true,
        cancellationBlockedReason: null,
      };
    case 'PREPARING':
      return {
        canCancel: false,
        cancellationBlockedReason:
          'Your order is already being prepared and can no longer be cancelled online. Please speak with the counter.',
      };
    case 'READY':
      return {
        canCancel: false,
        cancellationBlockedReason:
          'Your order is already ready and can no longer be cancelled online.',
      };
    case 'COMPLETED':
      return {
        canCancel: false,
        cancellationBlockedReason: 'This order has already been completed.',
      };
    case 'CANCELLED':
      return {
        canCancel: false,
        cancellationBlockedReason: 'This order has already been cancelled.',
      };
  }
}

export const TrackPhoneSchema = z
  .string()
  .trim()
  .min(7, 'Please enter the mobile number used for your booking')
  .max(24, 'Phone number is too long')
  .refine((value) => normalizeCustomerPhone(value) !== null, {
    error:
      'Please enter a valid 10-digit mobile number or international format (+91...)',
  });

export const TrackLookupQuerySchema = z.object({
  phone: TrackPhoneSchema,
});
export type TrackLookupQueryDto = z.infer<typeof TrackLookupQuerySchema>;

export const TrackCancelRequestSchema = z.object({
  phone: TrackPhoneSchema,
});
export type TrackCancelRequestDto = z.infer<typeof TrackCancelRequestSchema>;

export const TrackedOrderSchema = z.object({
  kind: z.literal('ORDER'),
  code: z.string().min(1),
  orderNumber: z.string().min(1),
  trackingToken: z.string().min(16),
  fulfilmentType: FulfilmentTypeSchema,
  tableLabel: z.string().nullable(),
  customerName: z.string().min(1),
  status: OrderStatusSchema,
  canCancel: z.boolean(),
  cancellationBlockedReason: z.string().nullable(),
  paymentMethod: PaymentMethodSchema,
  paymentStatus: PaymentStatusSchema,
  currency: CurrencyCodeSchema,
  subtotalPaise: z.number().int().nonnegative(),
  taxPaise: z.number().int().nonnegative(),
  totalPaise: z.number().int().nonnegative(),
  estimatedReadyAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  items: z.array(PublicOrderItemSnapshotSchema).min(1),
});
export type TrackedOrderDto = z.infer<typeof TrackedOrderSchema>;

export const TrackedReservationSchema = z.object({
  kind: z.literal('RESERVATION'),
  code: z.string().min(1),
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
export type TrackedReservationDto = z.infer<typeof TrackedReservationSchema>;

export const TrackedBookingSchema = z.discriminatedUnion('kind', [
  TrackedOrderSchema,
  TrackedReservationSchema,
]);
export type TrackedBookingDto = z.infer<typeof TrackedBookingSchema>;

export const TrackedBookingResponseSchema =
  createApiResponseSchema(TrackedBookingSchema);
export type TrackedBookingResponseDto = z.infer<
  typeof TrackedBookingResponseSchema
>;

export const RecentTrackedBookingSchema = z.object({
  kind: z.enum(['ORDER', 'RESERVATION']),
  code: z.string().min(1),
  trackingToken: z.string().min(1),
  customerPhone: z.string().min(1),
  customerName: z.string().min(1),
  status: z.union([OrderStatusSchema, ReservationStatusSchema]),
  createdAt: z.string().min(1),
  summaryLabel: z.string().min(1),
});
export type RecentTrackedBooking = z.infer<typeof RecentTrackedBookingSchema>;

export const RecentBookingsStorageSchema = z.array(RecentTrackedBookingSchema);

export function isBookingStatusActive(
  kind: 'ORDER' | 'RESERVATION',
  status: OrderStatus | ReservationStatus,
): boolean {
  if (kind === 'ORDER') {
    return status !== 'CANCELLED' && status !== 'COMPLETED';
  }
  return (
    status !== 'CANCELLED' &&
    status !== 'COMPLETED' &&
    status !== 'NO_SHOW'
  );
}
