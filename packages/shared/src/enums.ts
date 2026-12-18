import { z } from 'zod';

export const AdminRoleSchema = z.enum(['OWNER', 'STAFF']);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

export const FulfilmentTypeSchema = z.enum(['PICKUP', 'DINE_IN']);
export type FulfilmentType = z.infer<typeof FulfilmentTypeSchema>;

export const OrderStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const PaymentMethodSchema = z.enum(['PAY_AT_COUNTER']);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PaymentStatusSchema = z.enum([
  'UNPAID',
  'PAID',
  'WAIVED',
  'REFUNDED',
]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const ReservationStatusSchema = z.enum([
  'CONFIRMED',
  'SEATED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);
export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

export const CurrencyCodeSchema = z.enum(['INR']);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
export const DEFAULT_CURRENCY: CurrencyCode = 'INR';
