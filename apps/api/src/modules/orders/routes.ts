import {
  CreateOrderRequestSchema,
  type PublicOrderResponseDto,
} from '@cafe/shared';
import { Router, type RequestHandler } from 'express';
import { validateBody } from '../../middleware/validate-request.js';
import type { OrderService } from './service.js';

export function createOrdersRouter(options: {
  orderService: OrderService;
  orderCreationRateLimiter: RequestHandler;
  orderTrackingRateLimiter: RequestHandler;
}): Router {
  const {
    orderService,
    orderCreationRateLimiter,
    orderTrackingRateLimiter,
  } = options;
  const router = Router();

  router.post(
    '/',
    orderCreationRateLimiter,
    validateBody(CreateOrderRequestSchema),
    async (req, res) => {
      const result = await orderService.createOrder(
        req.body as Parameters<OrderService['createOrder']>[0],
      );
      const payload: PublicOrderResponseDto = {
        data: result.order,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.created ? 201 : 200).json(payload);
    },
  );

  router.get(
    '/track/:token',
    orderTrackingRateLimiter,
    async (req, res) => {
      const tokenParam =
        typeof req.params.token === 'string' ? req.params.token : '';
      const order = await orderService.trackOrderByToken(tokenParam);
      const payload: PublicOrderResponseDto = {
        data: order,
      };
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(payload);
    },
  );

  return router;
}
