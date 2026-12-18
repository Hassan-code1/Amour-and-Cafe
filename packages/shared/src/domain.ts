import { z } from 'zod';
import {
  OrderStatusSchema,
  PaymentStatusSchema,
  ReservationStatusSchema,
  type OrderStatus,
  type PaymentStatus,
  type ReservationStatus,
} from './enums.js';

export const PaymentProviderSchema = z.enum(['COUNTER', 'RAZORPAY']);
export type PaymentProvider = z.infer<typeof PaymentProviderSchema>;

export const PaymentRecordStatusSchema = z.enum([
  'PENDING',
  'CAPTURED',
  'FAILED',
  'REFUNDED',
]);
export type PaymentRecordStatus = z.infer<typeof PaymentRecordStatusSchema>;

export const SelectedOptionSnapshotSchema = z.object({
  groupName: z.string().min(1),
  optionName: z.string().min(1),
  priceDeltaPaise: z.number().int(),
});
export type SelectedOptionSnapshot = z.infer<typeof SelectedOptionSnapshotSchema>;

export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'READY', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const PAYMENT_STATUS_TRANSITIONS: Record<
  PaymentStatus,
  readonly PaymentStatus[]
> = {
  UNPAID: ['PAID', 'WAIVED'],
  PAID: ['REFUNDED'],
  WAIVED: [],
  REFUNDED: [],
};

export const RESERVATION_STATUS_TRANSITIONS: Record<
  ReservationStatus,
  readonly ReservationStatus[]
> = {
  CONFIRMED: ['SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
  SEATED: ['COMPLETED', 'CANCELLED', 'NO_SHOW'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

/**
 * Only active reservations count toward slot cover capacity in V1.
 */
export const ACTIVE_RESERVATION_STATUSES: readonly ReservationStatus[] = [
  'CONFIRMED',
  'SEATED',
];

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  const parsedFrom = OrderStatusSchema.safeParse(from);
  const parsedTo = OrderStatusSchema.safeParse(to);
  if (!parsedFrom.success || !parsedTo.success) {
    return false;
  }
  return ORDER_STATUS_TRANSITIONS[parsedFrom.data].includes(parsedTo.data);
}

export function canTransitionPaymentStatus(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  const parsedFrom = PaymentStatusSchema.safeParse(from);
  const parsedTo = PaymentStatusSchema.safeParse(to);
  if (!parsedFrom.success || !parsedTo.success) {
    return false;
  }
  return PAYMENT_STATUS_TRANSITIONS[parsedFrom.data].includes(parsedTo.data);
}

export function canTransitionReservationStatus(
  from: ReservationStatus,
  to: ReservationStatus,
): boolean {
  const parsedFrom = ReservationStatusSchema.safeParse(from);
  const parsedTo = ReservationStatusSchema.safeParse(to);
  if (!parsedFrom.success || !parsedTo.success) {
    return false;
  }
  return RESERVATION_STATUS_TRANSITIONS[parsedFrom.data].includes(parsedTo.data);
}

export function countsTowardSlotCapacity(status: ReservationStatus): boolean {
  return ACTIVE_RESERVATION_STATUSES.includes(status);
}
