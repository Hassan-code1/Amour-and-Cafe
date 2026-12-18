import { z } from 'zod';
import { createApiResponseSchema } from './api.js';
import { AdminRoleSchema } from './enums.js';

export const ADMIN_PASSWORD_MIN_LENGTH = 12;
export const ADMIN_PASSWORD_MAX_LENGTH = 200;

export const NormalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email());

export const AdminPasswordPolicySchema = z
  .string()
  .min(
    ADMIN_PASSWORD_MIN_LENGTH,
    `Password must be at least ${String(ADMIN_PASSWORD_MIN_LENGTH)} characters`,
  )
  .max(ADMIN_PASSWORD_MAX_LENGTH);

export const AdminLoginRequestSchema = z.object({
  email: NormalizedEmailSchema,
  password: z.string().min(1, 'Password is required').max(ADMIN_PASSWORD_MAX_LENGTH),
});
export type AdminLoginRequest = z.infer<typeof AdminLoginRequestSchema>;

export const AdminCreateUserRequestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: NormalizedEmailSchema,
  password: AdminPasswordPolicySchema,
  role: AdminRoleSchema,
});
export type AdminCreateUserRequest = z.infer<typeof AdminCreateUserRequestSchema>;

export const AdminUpdateUserStatusRequestSchema = z.object({
  isActive: z.boolean(),
});
export type AdminUpdateUserStatusRequest = z.infer<
  typeof AdminUpdateUserStatusRequestSchema
>;

export const AdminUserDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: AdminRoleSchema,
  isActive: z.boolean(),
  lastLoginAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type AdminUserDto = z.infer<typeof AdminUserDtoSchema>;

export const AdminAuthPayloadSchema = z.object({
  user: AdminUserDtoSchema,
});
export type AdminAuthPayload = z.infer<typeof AdminAuthPayloadSchema>;

export const AdminAuthResponseSchema = createApiResponseSchema(
  AdminAuthPayloadSchema,
);
export type AdminAuthResponseDto = z.infer<typeof AdminAuthResponseSchema>;

export const AdminUsersListResponseSchema = createApiResponseSchema(
  z.array(AdminUserDtoSchema),
);
export type AdminUsersListResponseDto = z.infer<
  typeof AdminUsersListResponseSchema
>;

export const AuditLogDtoSchema = z.object({
  id: z.string(),
  actorUserId: z.string().nullable(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.iso.datetime(),
});
export type AuditLogDto = z.infer<typeof AuditLogDtoSchema>;

export const AuditLogsListResponseSchema = createApiResponseSchema(
  z.array(AuditLogDtoSchema),
);
export type AuditLogsListResponseDto = z.infer<
  typeof AuditLogsListResponseSchema
>;
