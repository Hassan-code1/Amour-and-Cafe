import type { ApiErrorResponse } from '@cafe/shared';
import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import type { ApiEnv } from '../config/env.js';

export function createLoginRateLimiter(env: ApiEnv): RateLimitRequestHandler {
  return rateLimit({
    windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
    limit: env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many login attempts. Please try again later.',
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createOrderCreationRateLimiter(
  env: ApiEnv,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: env.ORDER_RATE_LIMIT_WINDOW_MS,
    limit: env.ORDER_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many order submissions. Please wait a moment and try again.',
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createOrderTrackingRateLimiter(
  env: ApiEnv,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: env.TRACKING_RATE_LIMIT_WINDOW_MS,
    limit: env.TRACKING_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many order tracking requests. Please try again shortly.',
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createReservationAvailabilityRateLimiter(
  env: ApiEnv,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: env.RESERVATION_AVAILABILITY_RATE_LIMIT_WINDOW_MS,
    limit: env.RESERVATION_AVAILABILITY_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message:
            'Too many availability checks. Please wait a moment and try again.',
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createReservationCreationRateLimiter(
  env: ApiEnv,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: env.RESERVATION_RATE_LIMIT_WINDOW_MS,
    limit: env.RESERVATION_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message:
            'Too many reservation attempts. Please wait a moment and try again.',
        },
      };
      res.status(429).json(body);
    },
  });
}

export function createReservationTrackingRateLimiter(
  env: ApiEnv,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: env.TRACKING_RATE_LIMIT_WINDOW_MS,
    limit: env.TRACKING_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message:
            'Too many reservation lookup requests. Please try again shortly.',
        },
      };
      res.status(429).json(body);
    },
  });
}
