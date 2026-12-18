import {
  TrackCancelRequestSchema,
  TrackLookupQuerySchema,
  type TrackedBookingResponseDto,
} from '@cafe/shared';
import { Router, type RequestHandler } from 'express';
import { HttpError } from '../../lib/http-error.js';
import { validateBody } from '../../middleware/validate-request.js';
import type { TrackService } from './service.js';

export function createTrackRouter(options: {
  trackService: TrackService;
  trackingRateLimiter: RequestHandler;
}): Router {
  const { trackService, trackingRateLimiter } = options;
  const router = Router();

  router.get('/:code', trackingRateLimiter, async (req, res) => {
    const parsed = TrackLookupQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'phone',
        message: issue.message,
      }));
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        issues[0]?.message ?? 'Please enter a valid mobile number.',
        { issues },
      );
    }

    const codeParam = typeof req.params.code === 'string' ? req.params.code : '';
    const booking = await trackService.lookupBooking(
      codeParam,
      parsed.data.phone,
    );
    const payload: TrackedBookingResponseDto = {
      data: booking,
    };
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(payload);
  });

  router.patch(
    '/:code/cancel',
    trackingRateLimiter,
    validateBody(TrackCancelRequestSchema),
    async (req, res) => {
      const codeParam =
        typeof req.params.code === 'string' ? req.params.code : '';
      const body = req.body as { phone: string };
      const booking = await trackService.cancelBooking(codeParam, body.phone);
      const payload: TrackedBookingResponseDto = {
        data: booking,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(payload);
    },
  );

  return router;
}
