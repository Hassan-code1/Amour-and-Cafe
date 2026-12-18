import { z } from 'zod';
import { createApiResponseSchema } from './api.js';
import { AdminPasswordPolicySchema, NormalizedEmailSchema } from './auth.js';
import { YYYY_MM_DD_DATE_REGEX } from './public.js';

export const StaffRoleSchema = z.enum(['admin', 'manager']);
export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const MENU_CATEGORY_NAMES = [
  'Signature Coffee',
  'Artisanal Teas',
  'All-Day Savoury',
  'Patisserie & Desserts',
  'Student Combos',
] as const;

export const StaffMenuCategorySchema = z.enum(MENU_CATEGORY_NAMES);
export type StaffMenuCategory = z.infer<typeof StaffMenuCategorySchema>;

export const DIETARY_TAG_NAMES = [
  'Vegetarian',
  'Vegan',
  'Eggetarian',
  'Non-Vegetarian',
] as const;

export const StaffDietaryTagSchema = z.enum(DIETARY_TAG_NAMES);
export type StaffDietaryTag = z.infer<typeof StaffDietaryTagSchema>;

export const StaffOrderStatusSchema = z.enum([
  'placed',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'cancelled',
]);
export type StaffOrderStatus = z.infer<typeof StaffOrderStatusSchema>;

export const StaffOrderTypeSchema = z.enum(['pickup', 'dine_in']);
export type StaffOrderType = z.infer<typeof StaffOrderTypeSchema>;

export const StaffReservationStatusSchema = z.enum([
  'pending',
  'confirmed',
  'checked_in',
  'completed',
  'cancelled',
  'no_show',
]);
export type StaffReservationStatus = z.infer<typeof StaffReservationStatusSchema>;

export const AnalyticsTimeframeSchema = z.enum(['24h', '7d', '30d', 'all']);
export type AnalyticsTimeframe = z.infer<typeof AnalyticsTimeframeSchema>;

export const StaffProfileDtoSchema = z.object({
  id: z.string().min(1),
  fullName: z.string().min(1),
  email: z.string().min(1),
  role: StaffRoleSchema,
  isActive: z.boolean(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
});
export type StaffProfileDto = z.infer<typeof StaffProfileDtoSchema>;

export const StaffProfileResponseSchema = createApiResponseSchema(
  StaffProfileDtoSchema,
);

export const CreateManagerRequestSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  email: NormalizedEmailSchema,
  password: AdminPasswordPolicySchema,
});
export type CreateManagerRequestDto = z.infer<typeof CreateManagerRequestSchema>;

export const UpdateManagerStatusRequestSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateManagerStatusRequestDto = z.infer<
  typeof UpdateManagerStatusRequestSchema
>;

export const ManagerRosterResponseSchema = createApiResponseSchema(
  z.array(StaffProfileDtoSchema),
);
export const ManagerSingleResponseSchema = createApiResponseSchema(
  StaffProfileDtoSchema,
);

export const StaffOrderItemJsonSchema = z.object({
  item_id: z.string().optional().nullable(),
  name: z.string().min(1),
  qty: z.number().int().positive(),
  unit_price_inr: z.number().int().nonnegative(),
  notes: z.string().nullable().optional(),
});
export type StaffOrderItemJson = z.infer<typeof StaffOrderItemJsonSchema>;

export const StaffOrderDtoSchema = z.object({
  id: z.string().min(1),
  trackingCode: z.string().min(1),
  trackingToken: z.string().nullable(),
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  orderType: StaffOrderTypeSchema,
  tableLabel: z.string().nullable(),
  notes: z.string().nullable(),
  source: z.string(),
  items: z.array(StaffOrderItemJsonSchema),
  subtotalInr: z.number().int().nonnegative(),
  taxInr: z.number().int().nonnegative(),
  totalInr: z.number().int().nonnegative(),
  status: StaffOrderStatusSchema,
  cancelReason: z.string().nullable(),
  isSeeded: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StaffOrderDto = z.infer<typeof StaffOrderDtoSchema>;

export const StaffOrdersListResponseSchema = createApiResponseSchema(
  z.array(StaffOrderDtoSchema),
);
export const StaffOrderSingleResponseSchema =
  createApiResponseSchema(StaffOrderDtoSchema);

export const UpdateStaffOrderStatusRequestSchema = z.object({
  status: StaffOrderStatusSchema,
  cancelReason: z.string().trim().max(240).optional().nullable(),
});
export type UpdateStaffOrderStatusRequestDto = z.infer<
  typeof UpdateStaffOrderStatusRequestSchema
>;

export const StaffReservationDtoSchema = z.object({
  id: z.string().min(1),
  bookingCode: z.string().min(1),
  trackingToken: z.string().nullable(),
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  reservationDate: z.string().regex(YYYY_MM_DD_DATE_REGEX),
  timeSlot: z.string().min(1),
  guests: z.number().int().positive(),
  specialRequest: z.string().nullable(),
  status: StaffReservationStatusSchema,
  isSeeded: z.boolean(),
  createdAt: z.string(),
});
export type StaffReservationDto = z.infer<typeof StaffReservationDtoSchema>;

export const StaffReservationsListResponseSchema = createApiResponseSchema(
  z.array(StaffReservationDtoSchema),
);
export const StaffReservationSingleResponseSchema = createApiResponseSchema(
  StaffReservationDtoSchema,
);

export const UpdateStaffReservationStatusRequestSchema = z.object({
  status: StaffReservationStatusSchema,
});
export type UpdateStaffReservationStatusRequestDto = z.infer<
  typeof UpdateStaffReservationStatusRequestSchema
>;

export const StaffMenuItemDtoSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  category: StaffMenuCategorySchema,
  description: z.string(),
  priceInr: z.number().int().nonnegative(),
  dietaryTag: StaffDietaryTagSchema,
  prepTimeMins: z.number().int().positive(),
  imagePath: z.string().min(1),
  isFeatured: z.boolean(),
  isAvailable: z.boolean(),
  isArchived: z.boolean(),
  createdAt: z.string(),
});
export type StaffMenuItemDto = z.infer<typeof StaffMenuItemDtoSchema>;

export const StaffMenuListResponseSchema = createApiResponseSchema(
  z.array(StaffMenuItemDtoSchema),
);
export const StaffMenuSingleResponseSchema = createApiResponseSchema(
  StaffMenuItemDtoSchema,
);

export const CreateStaffMenuItemRequestSchema = z.object({
  name: z.string().trim().min(2, 'Item name is required').max(120),
  category: StaffMenuCategorySchema,
  description: z.string().trim().min(5, 'Description is required').max(500),
  priceInr: z.coerce.number().int().min(20).max(5000),
  dietaryTag: StaffDietaryTagSchema.default('Vegetarian'),
  prepTimeMins: z.coerce.number().int().min(1).max(60).default(6),
  imagePath: z.string().trim().min(1, 'Please select or upload an image'),
  isFeatured: z.boolean().default(false),
});
export type CreateStaffMenuItemRequestDto = z.infer<
  typeof CreateStaffMenuItemRequestSchema
>;

export const UpdateStaffMenuItemRequestSchema = z.object({
  isAvailable: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  priceInr: z.coerce.number().int().min(20).max(5000).optional(),
});
export type UpdateStaffMenuItemRequestDto = z.infer<
  typeof UpdateStaffMenuItemRequestSchema
>;

export const AnalyticsItemBreakdownSchema = z.object({
  itemId: z.string().nullable(),
  name: z.string().min(1),
  unitsSold: z.number().int().nonnegative(),
  revenueInr: z.number().int().nonnegative(),
  sharePct: z.number().nonnegative(),
});
export type AnalyticsItemBreakdownDto = z.infer<
  typeof AnalyticsItemBreakdownSchema
>;

export const AdminAnalyticsDataSchema = z.object({
  timeframe: AnalyticsTimeframeSchema,
  kpis: z.object({
    ordersReceived: z.number().int().nonnegative(),
    onlineRevenueInr: z.number().int().nonnegative(),
    cancelledCount: z.number().int().nonnegative(),
    cancellationRatePct: z.number().nonnegative(),
    averageOrderValueInr: z.number().int().nonnegative(),
    reservationsCount: z.number().int().nonnegative(),
  }),
  itemBreakdown: z.array(AnalyticsItemBreakdownSchema),
  orders: z.array(StaffOrderDtoSchema),
});
export type AdminAnalyticsDataDto = z.infer<typeof AdminAnalyticsDataSchema>;

export const AdminAnalyticsResponseSchema = createApiResponseSchema(
  AdminAnalyticsDataSchema,
);

export const UploadedImageResponseSchema = createApiResponseSchema(
  z.object({
    imagePath: z.string().min(1),
  }),
);
