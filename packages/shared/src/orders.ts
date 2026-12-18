import { z } from 'zod';
import { createApiResponseSchema } from './api.js';
import { SelectedOptionSnapshotSchema } from './domain.js';
import {
  CurrencyCodeSchema,
  FulfilmentTypeSchema,
  OrderStatusSchema,
  PaymentMethodSchema,
  PaymentStatusSchema,
} from './enums.js';
import { MAX_CART_LINE_QUANTITY } from './menu.js';

export const TRACKING_TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/;
export const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

/**
 * Normalizes a customer phone number into a consistent E.164-like format
 * (10-digit Indian mobile numbers starting with 6-9 map to +91XXXXXXXXXX).
 * Returns null if the input is not a plausible phone number.
 */
export function normalizeCustomerPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s().-]+/g, '');
  if (!cleaned) {
    return null;
  }

  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }

  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }

  if (/^\d{8,15}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  return null;
}

export const CreateOrderItemInputSchema = z.object({
  menuItemId: z.string().trim().min(1).max(120),
  selectedOptionIds: z.array(z.string().trim().min(1).max(120)).max(50),
  quantity: z.number().int().min(1).max(MAX_CART_LINE_QUANTITY),
});
export type CreateOrderItemInput = z.infer<typeof CreateOrderItemInputSchema>;

export const CreateOrderRequestSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .regex(
        IDEMPOTENCY_KEY_REGEX,
        'Idempotency key must be 16-128 URL-safe characters',
      ),
    fulfilmentType: FulfilmentTypeSchema,
    tableLabel: z.string().trim().max(24).optional().nullable(),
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
        error: 'Please enter a valid 10-digit mobile number or international format (+91...)',
      }),
    notes: z
      .string()
      .trim()
      .max(300, 'Order notes must be 300 characters or fewer')
      .optional()
      .nullable(),
    items: z
      .array(CreateOrderItemInputSchema)
      .min(1, 'Your cart must contain at least one item')
      .max(50, 'Maximum 50 line items per order'),
  })
  .superRefine((data, ctx) => {
    if (data.fulfilmentType === 'DINE_IN') {
      const label = data.tableLabel?.trim() ?? '';
      if (label.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['tableLabel'],
          message: 'Please enter your table label for dine-in orders',
        });
      }
    }
  });
export type CreateOrderRequestDto = z.infer<typeof CreateOrderRequestSchema>;

export const PublicOrderItemSnapshotSchema = z.object({
  id: z.string().min(1),
  itemNameSnapshot: z.string().min(1),
  unitBasePricePaise: z.number().int().nonnegative(),
  selectedOptionsSnapshot: z.array(SelectedOptionSnapshotSchema),
  quantity: z.number().int().positive(),
  lineTotalPaise: z.number().int().nonnegative(),
});
export type PublicOrderItemSnapshotDto = z.infer<
  typeof PublicOrderItemSnapshotSchema
>;

/**
 * Public order tracking payload intentionally omits customerPhone and internal notes.
 */
export const PublicOrderTrackingSchema = z.object({
  orderNumber: z.string().min(1),
  trackingToken: z.string().min(16),
  fulfilmentType: FulfilmentTypeSchema,
  tableLabel: z.string().nullable(),
  customerName: z.string().min(1),
  status: OrderStatusSchema,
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
export type PublicOrderTrackingDto = z.infer<typeof PublicOrderTrackingSchema>;

export const PublicOrderResponseSchema = createApiResponseSchema(
  PublicOrderTrackingSchema,
);
export type PublicOrderResponseDto = z.infer<typeof PublicOrderResponseSchema>;

export const ORDER_STATUS_LABELS: Record<
  z.infer<typeof OrderStatusSchema>,
  string
> = {
  PENDING: 'Received',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY: 'Ready',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};
