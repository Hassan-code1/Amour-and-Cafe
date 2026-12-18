import {
  CreateReservationRequestSchema,
  ReservationAvailabilityQuerySchema,
  type PublicReservationResponseDto,
  type ReservationAvailabilityResponseDto,
} from '@cafe/shared';
import { Router, type RequestHandler } from 'express';
import { HttpError } from '../../lib/http-error.js';
import { validateBody } from '../../middleware/validate-request.js';
import type { ReservationService } from './service.js';

export function createReservationsRouter(options: {
  reservationService: ReservationService;
  reservationAvailabilityRateLimiter: RequestHandler;
  reservationCreationRateLimiter: RequestHandler;
  reservationTrackingRateLimiter: RequestHandler;
}): Router {
  const {
    reservationService,
    reservationAvailabilityRateLimiter,
    reservationCreationRateLimiter,
    reservationTrackingRateLimiter,
  } = options;
  const router = Router();

  router.get(
    '/availability',
    reservationAvailabilityRateLimiter,
    async (req, res) => {
      const parsed = ReservationAvailabilityQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => ({
          path: issue.path.join('.') || 'query',
          message: issue.message,
        }));
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          issues[0]?.message ?? 'Invalid availability query parameters',
          { issues },
        );
      }

      const availability = await reservationService.getAvailability(parsed.data);
      const payload: ReservationAvailabilityResponseDto = {
        data: availability,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(payload);
    },
  );

  router.post(
    '/',
    reservationCreationRateLimiter,
    validateBody(CreateReservationRequestSchema),
    async (req, res) => {
      const result = await reservationService.createReservation(
        req.body as Parameters<ReservationService['createReservation']>[0],
      );
      const payload: PublicReservationResponseDto = {
        data: result.reservation,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.created ? 201 : 200).json(payload);
    },
  );

  router.get(
    '/track/:token',
    reservationTrackingRateLimiter,
    async (req, res) => {
      const tokenParam =
        typeof req.params.token === 'string' ? req.params.token : '';
      const reservation =
        await reservationService.trackReservationByToken(tokenParam);
      const payload: PublicReservationResponseDto = {
        data: reservation,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(payload);
    },
  );

  router.post(
    '/track/:token/cancel',
    reservationTrackingRateLimiter,
    async (req, res) => {
      const tokenParam =
        typeof req.params.token === 'string' ? req.params.token : '';
      const reservation =
        await reservationService.cancelReservationByToken(tokenParam);
      const payload: PublicReservationResponseDto = {
        data: reservation,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(payload);
    },
  );

  return router;
}
