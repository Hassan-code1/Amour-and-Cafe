import { z } from 'zod';

export const ApiErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorPayloadSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string().min(1),
  details: z.unknown().optional(),
});

export const ApiErrorResponseSchema = z.object({
  error: ApiErrorPayloadSchema,
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export const ApiMetaSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  total: z.number().int().nonnegative().optional(),
});
export type ApiMeta = z.infer<typeof ApiMetaSchema>;

export function createApiResponseSchema<T extends z.ZodType>(dataSchema: T) {
  return z.object({
    data: dataSchema,
    meta: ApiMetaSchema.optional(),
  });
}

export interface ApiSuccessResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export const HealthCheckDataSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('cafe-api'),
  environment: z.enum(['development', 'test', 'production']),
  timestamp: z.iso.datetime(),
  uptimeSeconds: z.number().int().nonnegative(),
});
export type HealthCheckData = z.infer<typeof HealthCheckDataSchema>;

export const HealthResponseSchema = createApiResponseSchema(HealthCheckDataSchema);
export type HealthResponseDto = z.infer<typeof HealthResponseSchema>;
