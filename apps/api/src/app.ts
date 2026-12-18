import type { HealthResponseDto } from '@cafe/shared';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import helmet, { type HelmetOptions } from 'helmet';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAllowedOrigins, type ApiEnv } from './config/env.js';
import { prisma } from './lib/db.js';
import {
  checkSupabaseServerStatus,
  getSupabaseAdminClient,
  isSupabaseServerConfigured,
} from './lib/supabase.js';
import { createRequireAuth } from './middleware/auth.js';
import { createCsrfOriginMiddleware } from './middleware/csrf-origin.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createRequireStaffAuth } from './middleware/staff-auth.js';
import {
  createLoginRateLimiter,
  createOrderCreationRateLimiter,
  createOrderTrackingRateLimiter,
  createReservationAvailabilityRateLimiter,
  createReservationCreationRateLimiter,
  createReservationTrackingRateLimiter,
} from './middleware/rate-limiter.js';
import {
  PrismaAuditRepository,
  type AuditRepository,
} from './modules/audit/repository.js';
import { createAuditRouter } from './modules/audit/routes.js';
import { AuditService } from './modules/audit/service.js';
import {
  PrismaAuthRepository,
  type AuthRepository,
} from './modules/auth/repository.js';
import {
  createAdminAuthRouter,
  createAdminUsersRouter,
} from './modules/auth/routes.js';
import { AuthService } from './modules/auth/service.js';
import {
  PrismaMenuRepository,
  ProvisionalMenuRepository,
  type MenuRepository,
} from './modules/menu/repository.js';
import { createMenuRouter } from './modules/menu/routes.js';
import { MenuService } from './modules/menu/service.js';
import {
  PrismaOrderRepository,
  ProvisionalOrderRepository,
  type OrderRepository,
} from './modules/orders/repository.js';
import { createOrdersRouter } from './modules/orders/routes.js';
import { OrderService } from './modules/orders/service.js';
import {
  PrismaPublicRepository,
  ProvisionalPublicRepository,
  type PublicRepository,
} from './modules/public/repository.js';
import { createPublicRouter } from './modules/public/routes.js';
import { PublicService } from './modules/public/service.js';
import {
  PrismaReservationRepository,
  ProvisionalReservationRepository,
  type ReservationRepository,
} from './modules/reservations/repository.js';
import { createReservationsRouter } from './modules/reservations/routes.js';
import { ReservationService } from './modules/reservations/service.js';
import { createSeoDiscoveryRouter } from './modules/seo/routes.js';
import { createWebDistRouter } from './modules/seo/ssr-middleware.js';
import {
  SupabaseMenuRepository,
  SupabaseOrderRepository,
  SupabaseReservationRepository,
} from './modules/supabase-ops/repositories.js';
import { createSupabaseOpsRouter } from './modules/supabase-ops/routes.js';
import { createTrackRouter } from './modules/track/routes.js';
import { TrackService } from './modules/track/service.js';

export interface AppDependencies {
  authRepository?: AuthRepository;
  auditRepository?: AuditRepository;
  menuRepository?: MenuRepository;
  orderRepository?: OrderRepository;
  publicRepository?: PublicRepository;
  reservationRepository?: ReservationRepository;
  webDistDir?: string;
  now?: () => Date;
}

const currentModuleDir = dirname(fileURLToPath(import.meta.url));
const WEB_DIST_CANDIDATES = [
  resolve(currentModuleDir, '../../web/dist'),
  resolve(currentModuleDir, '../../../web/dist'),
];
const DEFAULT_WEB_DIST_DIR =
  WEB_DIST_CANDIDATES.find((candidate) => existsSync(resolve(candidate, 'index.html'))) ??
  WEB_DIST_CANDIDATES[0] ??
  resolve(currentModuleDir, '../../web/dist');

type HelmetMiddlewareFactory = (
  options?: Readonly<HelmetOptions>,
) => RequestHandler;

/**
 * Resolves Helmet's middleware factory across ESM (`index.d.mts`) and CJS/namespace
 * (`index.d.cts`) interop modes used by different Node/Vercel TypeScript resolvers.
 */
function resolveHelmetFactory(imported: unknown): HelmetMiddlewareFactory {
  if (typeof imported === 'function') {
    return imported as HelmetMiddlewareFactory;
  }
  if (
    imported !== null &&
    typeof imported === 'object' &&
    'default' in imported &&
    typeof imported.default === 'function'
  ) {
    return imported.default as HelmetMiddlewareFactory;
  }
  throw new TypeError('Unable to initialize helmet middleware.');
}

export function createApp(env: ApiEnv, deps: AppDependencies = {}): Express {
  const app = express();

  const allowedOrigins = new Set(getAllowedOrigins(env));
  const helmetMiddleware = resolveHelmetFactory(helmet);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmetMiddleware({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https:'],
          frameSrc: ["'self'", 'https://www.google.com'],
        },
      },
    }),
  );
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin || allowedOrigins.has(requestOrigin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(createCsrfOriginMiddleware(env));

  const supabaseAdmin =
    env.NODE_ENV !== 'test' && isSupabaseServerConfigured(env)
      ? getSupabaseAdminClient(env)
      : null;

  const authRepository = deps.authRepository ?? new PrismaAuthRepository(prisma);
  const auditRepository =
    deps.auditRepository ?? new PrismaAuditRepository(prisma);
  const publicRepository =
    deps.publicRepository ??
    (supabaseAdmin
      ? new ProvisionalPublicRepository()
      : env.DATABASE_URL
        ? new PrismaPublicRepository(prisma)
        : new ProvisionalPublicRepository());
  const menuRepository =
    deps.menuRepository ??
    (supabaseAdmin
      ? new SupabaseMenuRepository(supabaseAdmin)
      : env.DATABASE_URL
        ? new PrismaMenuRepository(prisma)
        : new ProvisionalMenuRepository());
  const orderRepository =
    deps.orderRepository ??
    (supabaseAdmin
      ? new SupabaseOrderRepository(supabaseAdmin)
      : env.DATABASE_URL
        ? new PrismaOrderRepository(prisma)
        : new ProvisionalOrderRepository());
  const reservationRepository =
    deps.reservationRepository ??
    (supabaseAdmin
      ? new SupabaseReservationRepository(supabaseAdmin)
      : env.DATABASE_URL
        ? new PrismaReservationRepository(prisma)
        : new ProvisionalReservationRepository());

  const auditService = new AuditService(auditRepository);
  const authService = new AuthService(
    authRepository,
    auditService,
    env,
    deps.now,
  );
  const menuService = new MenuService(menuRepository);
  const orderService = new OrderService(orderRepository, deps.now);
  const publicService = new PublicService(publicRepository, deps.now);
  const reservationService = new ReservationService(
    reservationRepository,
    deps.now,
  );
  const trackService = new TrackService(
    orderRepository,
    reservationRepository,
    deps.now,
  );
  const requireAuth = createRequireAuth(authService);
  const loginRateLimiter = createLoginRateLimiter(env);
  const orderCreationRateLimiter = createOrderCreationRateLimiter(env);
  const orderTrackingRateLimiter = createOrderTrackingRateLimiter(env);
  const reservationAvailabilityRateLimiter =
    createReservationAvailabilityRateLimiter(env);
  const reservationCreationRateLimiter =
    createReservationCreationRateLimiter(env);
  const reservationTrackingRateLimiter =
    createReservationTrackingRateLimiter(env);

  app.get('/api/v1/health', (_req, res) => {
    const payload: HealthResponseDto = {
      data: {
        status: 'ok',
        service: 'cafe-api',
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
      },
    };
    res.status(200).json(payload);
  });

  app.get('/api/v1/health/supabase', (_req, res, next) => {
    checkSupabaseServerStatus(env)
      .then((status) => {
        res.status(200).json({ data: status });
      })
      .catch(next);
  });

  app.use('/api/v1/public', createPublicRouter({ publicService }));
  app.use('/api/v1/menu', createMenuRouter({ menuService }));
  app.use(
    '/api/v1/orders',
    createOrdersRouter({
      orderService,
      orderCreationRateLimiter,
      orderTrackingRateLimiter,
    }),
  );
  app.use(
    '/api/v1/reservations',
    createReservationsRouter({
      reservationService,
      reservationAvailabilityRateLimiter,
      reservationCreationRateLimiter,
      reservationTrackingRateLimiter,
    }),
  );
  app.use(
    '/api/v1/track',
    createTrackRouter({
      trackService,
      trackingRateLimiter: orderTrackingRateLimiter,
    }),
  );
  app.use(createSeoDiscoveryRouter(env));

  app.use(
    '/api/v1/admin/auth',
    createAdminAuthRouter({
      authService,
      env,
      requireAuth,
      loginRateLimiter,
    }),
  );

  app.use(
    '/api/v1/admin/users',
    createAdminUsersRouter({
      authService,
      requireAuth,
    }),
  );

  app.use(
    '/api/v1/admin/audit-logs',
    createAuditRouter(auditService, requireAuth),
  );

  const requireStaffAuth = createRequireStaffAuth(env);
  app.use(
    '/api/v1/admin',
    createSupabaseOpsRouter({
      env,
      requireStaffAuth,
      now: deps.now,
    }),
  );

  const webDistDir = deps.webDistDir ?? DEFAULT_WEB_DIST_DIR;
  const shouldServeWebDist =
    Boolean(deps.webDistDir) ||
    env.SERVE_WEB_DIST === 'true' ||
    (env.SERVE_WEB_DIST !== 'false' &&
      env.NODE_ENV === 'production' &&
      existsSync(resolve(webDistDir, 'index.html')));

  if (shouldServeWebDist && existsSync(resolve(webDistDir, 'index.html'))) {
    app.use(
      createWebDistRouter({
        webDistDir,
        publicService,
        env,
      }),
    );
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
