import type { AuditLogsListResponseDto } from '@cafe/shared';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../../lib/http-error.js';
import { requireRole } from '../../middleware/auth.js';
import type { AuditService } from './service.js';

const AuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export function createAuditRouter(
  auditService: AuditService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    requireRole('OWNER'),
    async (req, res) => {
      const parsed = AuditQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid pagination query');
      }

      const result = await auditService.list(parsed.data);
      const response: AuditLogsListResponseDto = {
        data: result.items,
        meta: {
          page: parsed.data.page,
          pageSize: parsed.data.pageSize,
          total: result.total,
        },
      };
      res.status(200).json(response);
    },
  );

  return router;
}
