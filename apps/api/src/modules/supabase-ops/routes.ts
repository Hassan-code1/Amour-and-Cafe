import {
  AnalyticsTimeframeSchema,
  CreateManagerRequestSchema,
  CreateStaffMenuItemRequestSchema,
  DEFAULT_TIMEZONE,
  StaffOrderStatusSchema,
  UpdateManagerStatusRequestSchema,
  UpdateStaffMenuItemRequestSchema,
  UpdateStaffOrderStatusRequestSchema,
  UpdateStaffReservationStatusRequestSchema,
  YYYY_MM_DD_DATE_REGEX,
  type AdminAnalyticsDataDto,
  type AnalyticsItemBreakdownDto,
  type AnalyticsTimeframe,
  type StaffMenuItemDto,
  type StaffOrderDto,
  type StaffProfileDto,
  type StaffReservationDto,
} from '@cafe/shared';
import express, { Router, type RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import type { ApiEnv } from '../../config/env.js';
import { HttpError } from '../../lib/http-error.js';
import { getSupabaseAdminClient } from '../../lib/supabase.js';
import { toCafeDateString } from '../../lib/time.js';
import {
  mapStaffProfileRow,
  requireStaffRole,
} from '../../middleware/staff-auth.js';
import { validateBody } from '../../middleware/validate-request.js';
import {
  parseOrderItemsJson,
  type SupabaseMenuItemRow,
  type SupabaseOrderRow,
  type SupabaseReservationRow,
} from './repositories.js';

function mapOrderRowToStaffDto(row: SupabaseOrderRow): StaffOrderDto {
  return {
    id: row.id,
    trackingCode: row.tracking_code,
    trackingToken: row.tracking_token,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    orderType: row.order_type,
    tableLabel: row.table_label,
    notes: row.notes,
    source: row.source,
    items: parseOrderItemsJson(row.items),
    subtotalInr: row.subtotal_inr,
    taxInr: row.tax_inr,
    totalInr: row.total_inr,
    status: row.status,
    cancelReason: row.cancel_reason,
    isSeeded: row.is_seeded,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReservationRowToStaffDto(
  row: SupabaseReservationRow,
): StaffReservationDto {
  return {
    id: row.id,
    bookingCode: row.booking_code,
    trackingToken: row.tracking_token,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    reservationDate: row.reservation_date,
    timeSlot: row.time_slot,
    guests: row.guests,
    specialRequest: row.special_request,
    status: row.status,
    isSeeded: row.is_seeded,
    createdAt: row.created_at,
  };
}

function mapMenuItemRowToStaffDto(row: SupabaseMenuItemRow): StaffMenuItemDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    description: row.description,
    priceInr: row.price_inr,
    dietaryTag: row.dietary_tag,
    prepTimeMins: row.prep_time_mins,
    imagePath: row.image_path,
    isFeatured: row.is_featured,
    isAvailable: row.is_available,
    isArchived: row.is_archived,
    createdAt: row.created_at,
  };
}

function getCutoffIso(timeframe: AnalyticsTimeframe, now: Date): string | null {
  const ms = now.getTime();
  switch (timeframe) {
    case '24h':
      return new Date(ms - 24 * 60 * 60 * 1000).toISOString();
    case '7d':
      return new Date(ms - 7 * 24 * 60 * 60 * 1000).toISOString();
    case '30d':
      return new Date(ms - 30 * 24 * 60 * 60 * 1000).toISOString();
    case 'all':
      return null;
  }
}

function slugifyName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'menu-item';
}

function detectImageFormat(
  buffer: Buffer,
): { mime: string; ext: string } | null {
  if (buffer.length < 12) {
    return null;
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function createSupabaseOpsRouter(options: {
  env: ApiEnv;
  requireStaffAuth: RequestHandler;
  now?: () => Date;
}): Router {
  const { env, requireStaffAuth, now = () => new Date() } = options;
  const router = Router();

  function requireAdminClient() {
    const client = getSupabaseAdminClient(env);
    if (!client) {
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        'Supabase service role credentials are not configured.',
      );
    }
    return client;
  }

  // --- Staff Session Profile ---
  router.get(
    '/staff/me',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    (req, res) => {
      if (!req.staffAuth) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: req.staffAuth.profile });
    },
  );

  // --- Admin Analytics Dashboard (admin only, website-only orders) ---
  router.get(
    '/analytics',
    requireStaffAuth,
    requireStaffRole('admin'),
    async (req, res) => {
      const parsedTimeframe = AnalyticsTimeframeSchema.safeParse(
        typeof req.query.timeframe === 'string' ? req.query.timeframe : '30d',
      );
      if (!parsedTimeframe.success) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Invalid timeframe parameter. Use 24h, 7d, 30d, or all.',
        );
      }

      const timeframe = parsedTimeframe.data;
      const searchQuery =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';
      const rawStatus =
        typeof req.query.status === 'string' && req.query.status.trim() !== ''
          ? req.query.status.trim()
          : undefined;
      const statusFilter = rawStatus
        ? StaffOrderStatusSchema.safeParse(rawStatus)
        : null;
      if (statusFilter && !statusFilter.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid status filter.');
      }

      const adminClient = requireAdminClient();
      const cutoffIso = getCutoffIso(timeframe, now());

      let ordersQuery = adminClient
        .from('orders')
        .select('*')
        .eq('source', 'website')
        .order('created_at', { ascending: false })
        .limit(1000);

      let reservationsQuery = adminClient
        .from('reservations')
        .select('id', { count: 'exact', head: true });

      if (cutoffIso) {
        ordersQuery = ordersQuery.gte('created_at', cutoffIso);
        reservationsQuery = reservationsQuery.gte('created_at', cutoffIso);
      }

      const [ordersResult, reservationsResult] = await Promise.all([
        ordersQuery,
        reservationsQuery,
      ]);

      if (ordersResult.error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to load website order analytics.',
        );
      }

      const allRows = ordersResult.data as SupabaseOrderRow[];
      const ordersReceived = allRows.length;
      let cancelledCount = 0;
      let completedOrActiveCount = 0;
      let onlineRevenueInr = 0;
      let totalUnitsSold = 0;

      const breakdownMap = new Map<
        string,
        { itemId: string | null; name: string; unitsSold: number; revenueInr: number }
      >();

      for (const row of allRows) {
        if (row.status === 'cancelled') {
          cancelledCount += 1;
          continue;
        }
        completedOrActiveCount += 1;
        onlineRevenueInr += row.total_inr;

        const parsedItems = parseOrderItemsJson(row.items);
        for (const item of parsedItems) {
          const key = item.name.trim().toLowerCase();
          const current = breakdownMap.get(key) ?? {
            itemId: item.item_id ?? null,
            name: item.name,
            unitsSold: 0,
            revenueInr: 0,
          };
          current.unitsSold += item.qty;
          current.revenueInr += item.unit_price_inr * item.qty;
          totalUnitsSold += item.qty;
          breakdownMap.set(key, current);
        }
      }

      const cancellationRatePct =
        ordersReceived > 0
          ? Number(((cancelledCount / ordersReceived) * 100).toFixed(1))
          : 0;
      const averageOrderValueInr =
        completedOrActiveCount > 0
          ? Math.round(onlineRevenueInr / completedOrActiveCount)
          : 0;

      const itemBreakdown: AnalyticsItemBreakdownDto[] = Array.from(
        breakdownMap.values(),
      )
        .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueInr - a.revenueInr)
        .map((entry) => ({
          ...entry,
          sharePct:
            totalUnitsSold > 0
              ? Number(((entry.unitsSold / totalUnitsSold) * 100).toFixed(1))
              : 0,
        }));

      const filteredRows = allRows.filter((row) => {
        if (statusFilter?.success && row.status !== statusFilter.data) {
          return false;
        }
        if (searchQuery) {
          const haystack =
            `${row.tracking_code} ${row.customer_name} ${row.customer_phone}`.toLowerCase();
          if (!haystack.includes(searchQuery)) {
            return false;
          }
        }
        return true;
      });

      const payload: AdminAnalyticsDataDto = {
        timeframe,
        kpis: {
          ordersReceived,
          onlineRevenueInr,
          cancelledCount,
          cancellationRatePct,
          averageOrderValueInr,
          reservationsCount: reservationsResult.count ?? 0,
        },
        itemBreakdown,
        orders: filteredRows.slice(0, 150).map(mapOrderRowToStaffDto),
      };

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: payload });
    },
  );

  // --- Manager Roster & Creation (admin only) ---
  router.get(
    '/managers',
    requireStaffAuth,
    requireStaffRole('admin'),
    async (_req, res) => {
      const adminClient = requireAdminClient();
      const { data, error } = await adminClient
        .from('staff_profiles')
        .select('id, full_name, email, role, is_active, created_by, created_at')
        .order('role', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to load staff roster.',
        );
      }

      const profiles: StaffProfileDto[] = (
        data as Array<{
          id: string;
          full_name: string;
          email: string;
          role: 'admin' | 'manager';
          is_active: boolean;
          created_by: string | null;
          created_at: string;
        }>
      ).map(mapStaffProfileRow);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: profiles });
    },
  );

  router.post(
    '/managers',
    requireStaffAuth,
    requireStaffRole('admin'),
    validateBody(CreateManagerRequestSchema),
    async (req, res) => {
      if (!req.staffAuth) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      const actorId = req.staffAuth.profile.id;
      const body = req.body as {
        fullName: string;
        email: string;
        password: string;
      };
      const adminClient = requireAdminClient();

      const { data: existingProfile } = await adminClient
        .from('staff_profiles')
        .select('id')
        .eq('email', body.email)
        .maybeSingle();

      if (existingProfile) {
        throw new HttpError(
          409,
          'CONFLICT',
          'A staff account with this email already exists.',
        );
      }

      const { data: createdAuth, error: createAuthError } =
        await adminClient.auth.admin.createUser({
          email: body.email,
          password: body.password,
          email_confirm: true,
          user_metadata: {
            full_name: body.fullName,
          },
        });

      if (createAuthError) {
        const message = createAuthError.message;
        const status = message.toLowerCase().includes('already') ? 409 : 400;
        throw new HttpError(
          status,
          status === 409 ? 'CONFLICT' : 'VALIDATION_ERROR',
          message,
        );
      }

      const { data: insertedProfile, error: profileError } = await adminClient
        .from('staff_profiles')
        .insert({
          id: createdAuth.user.id,
          full_name: body.fullName,
          email: body.email,
          role: 'manager',
          is_active: true,
          created_by: actorId,
        })
        .select('id, full_name, email, role, is_active, created_by, created_at')
        .single<{
          id: string;
          full_name: string;
          email: string;
          role: 'admin' | 'manager';
          is_active: boolean;
          created_by: string | null;
          created_at: string;
        }>();

      if (profileError) {
        await adminClient.auth.admin.deleteUser(createdAuth.user.id);
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to create manager profile record.',
        );
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ data: mapStaffProfileRow(insertedProfile) });
    },
  );

  router.patch(
    '/managers/:id',
    requireStaffAuth,
    requireStaffRole('admin'),
    validateBody(UpdateManagerStatusRequestSchema),
    async (req, res) => {
      if (!req.staffAuth) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
      }
      const targetId = typeof req.params.id === 'string' ? req.params.id : '';
      const body = req.body as { isActive: boolean };
      if (!targetId) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Manager ID is required');
      }
      if (targetId === req.staffAuth.profile.id && !body.isActive) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Cannot deactivate your own admin account.',
        );
      }

      const adminClient = requireAdminClient();
      const { data: target, error: findError } = await adminClient
        .from('staff_profiles')
        .select('id, role')
        .eq('id', targetId)
        .maybeSingle<{ id: string; role: 'admin' | 'manager' }>();

      if (findError) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to look up staff profile.',
        );
      }
      if (!target) {
        throw new HttpError(404, 'NOT_FOUND', 'Manager profile not found.');
      }
      if (target.role !== 'manager') {
        throw new HttpError(
          403,
          'FORBIDDEN',
          'Only manager access can be toggled from this roster.',
        );
      }

      const { data: updated, error: updateError } = await adminClient
        .from('staff_profiles')
        .update({ is_active: body.isActive })
        .eq('id', targetId)
        .select('id, full_name, email, role, is_active, created_by, created_at')
        .single<{
          id: string;
          full_name: string;
          email: string;
          role: 'admin' | 'manager';
          is_active: boolean;
          created_by: string | null;
          created_at: string;
        }>();

      if (updateError) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to update manager status.',
        );
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: mapStaffProfileRow(updated) });
    },
  );

  // --- Manager Operations: Today's Orders ---
  router.get(
    '/ops/orders',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    async (req, res) => {
      const adminClient = requireAdminClient();
      const searchQuery =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';

      const todayIst = toCafeDateString(now(), DEFAULT_TIMEZONE);
      const todayStartUtc = new Date(`${todayIst}T00:00:00+05:30`).toISOString();

      const { data, error } = await adminClient
        .from('orders')
        .select('*')
        .eq('source', 'website')
        .or(
          `created_at.gte.${todayStartUtc},status.in.(placed,accepted,preparing,ready)`,
        )
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to load operational orders.',
        );
      }

      const rows = data as SupabaseOrderRow[];
      const filtered = searchQuery
        ? rows.filter((row) =>
            `${row.tracking_code} ${row.customer_phone} ${row.customer_name}`
              .toLowerCase()
              .includes(searchQuery),
          )
        : rows;

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: filtered.map(mapOrderRowToStaffDto) });
    },
  );

  router.patch(
    '/ops/orders/:id/status',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    validateBody(UpdateStaffOrderStatusRequestSchema),
    async (req, res) => {
      const orderId = typeof req.params.id === 'string' ? req.params.id : '';
      const body = req.body as {
        status: SupabaseOrderRow['status'];
        cancelReason?: string | null;
      };
      if (!orderId) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Order ID is required.');
      }

      const adminClient = requireAdminClient();
      const { data: existing, error: findError } = await adminClient
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle<SupabaseOrderRow>();

      if (findError) {
        throw new HttpError(500, 'INTERNAL_ERROR', 'Unable to load order.');
      }
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Order not found.');
      }

      const { data: updated, error: updateError } = await adminClient
        .from('orders')
        .update({
          status: body.status,
          cancel_reason:
            body.status === 'cancelled'
              ? body.cancelReason?.trim() || 'Cancelled by cafe counter'
              : null,
        })
        .eq('id', orderId)
        .select('*')
        .single<SupabaseOrderRow>();

      if (updateError) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to update order status.',
        );
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: mapOrderRowToStaffDto(updated) });
    },
  );

  // --- Manager Operations: Reservations ---
  router.get(
    '/ops/reservations',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    async (req, res) => {
      const rawDate =
        typeof req.query.date === 'string' && req.query.date.trim() !== ''
          ? req.query.date.trim()
          : toCafeDateString(now(), DEFAULT_TIMEZONE);

      if (!YYYY_MM_DD_DATE_REGEX.test(rawDate)) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Invalid reservation date (expected YYYY-MM-DD).',
        );
      }

      const adminClient = requireAdminClient();
      const { data, error } = await adminClient
        .from('reservations')
        .select('*')
        .eq('reservation_date', rawDate)
        .order('time_slot', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to load reservations.',
        );
      }

      const rows = data as SupabaseReservationRow[];
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: rows.map(mapReservationRowToStaffDto) });
    },
  );

  router.patch(
    '/ops/reservations/:id/status',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    validateBody(UpdateStaffReservationStatusRequestSchema),
    async (req, res) => {
      const resId = typeof req.params.id === 'string' ? req.params.id : '';
      const body = req.body as { status: SupabaseReservationRow['status'] };
      if (!resId) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Reservation ID is required.',
        );
      }

      const adminClient = requireAdminClient();
      const { data: updated, error } = await adminClient
        .from('reservations')
        .update({ status: body.status })
        .eq('id', resId)
        .select('*')
        .maybeSingle<SupabaseReservationRow>();

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to update reservation status.',
        );
      }
      if (!updated) {
        throw new HttpError(404, 'NOT_FOUND', 'Reservation not found.');
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: mapReservationRowToStaffDto(updated) });
    },
  );

  // --- Manager Operations: Menu Management ---
  router.get(
    '/ops/menu',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    async (_req, res) => {
      const adminClient = requireAdminClient();
      const { data, error } = await adminClient
        .from('menu_items')
        .select('*')
        .eq('is_archived', false)
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: true });

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to load menu inventory.',
        );
      }

      const rows = data as SupabaseMenuItemRow[];
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: rows.map(mapMenuItemRowToStaffDto) });
    },
  );

  router.post(
    '/ops/menu',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    validateBody(CreateStaffMenuItemRequestSchema),
    async (req, res) => {
      const body = req.body as {
        name: string;
        category: SupabaseMenuItemRow['category'];
        description: string;
        priceInr: number;
        dietaryTag: SupabaseMenuItemRow['dietary_tag'];
        prepTimeMins: number;
        imagePath: string;
        isFeatured: boolean;
      };
      const adminClient = requireAdminClient();
      const baseSlug = slugifyName(body.name);
      const uniqueSlug = `${baseSlug}-${randomUUID().slice(0, 6)}`;

      const { data, error } = await adminClient
        .from('menu_items')
        .insert({
          slug: uniqueSlug,
          name: body.name,
          category: body.category,
          description: body.description,
          price_inr: body.priceInr,
          dietary_tag: body.dietaryTag,
          prep_time_mins: body.prepTimeMins,
          image_path: body.imagePath,
          is_featured: body.isFeatured,
          is_available: true,
          is_archived: false,
        })
        .select('*')
        .single<SupabaseMenuItemRow>();

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to add menu item.',
        );
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ data: mapMenuItemRowToStaffDto(data) });
    },
  );

  router.patch(
    '/ops/menu/:id',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    validateBody(UpdateStaffMenuItemRequestSchema),
    async (req, res) => {
      const itemId = typeof req.params.id === 'string' ? req.params.id : '';
      const body = req.body as {
        isAvailable?: boolean;
        isArchived?: boolean;
        isFeatured?: boolean;
        priceInr?: number;
      };
      if (!itemId) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Menu item ID is required.');
      }

      const patch: Record<string, unknown> = {};
      if (body.isAvailable !== undefined) patch.is_available = body.isAvailable;
      if (body.isArchived !== undefined) patch.is_archived = body.isArchived;
      if (body.isFeatured !== undefined) patch.is_featured = body.isFeatured;
      if (body.priceInr !== undefined) patch.price_inr = body.priceInr;

      if (Object.keys(patch).length === 0) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'No menu item updates supplied.',
        );
      }

      const adminClient = requireAdminClient();
      const { data, error } = await adminClient
        .from('menu_items')
        .update(patch)
        .eq('id', itemId)
        .select('*')
        .maybeSingle<SupabaseMenuItemRow>();

      if (error) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          'Unable to update menu item.',
        );
      }
      if (!data) {
        throw new HttpError(404, 'NOT_FOUND', 'Menu item not found.');
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ data: mapMenuItemRowToStaffDto(data) });
    },
  );

  router.post(
    '/ops/menu/upload-image',
    requireStaffAuth,
    requireStaffRole('admin', 'manager'),
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
      limit: '5mb',
    }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Please attach a JPEG, PNG, or WEBP image file (max 5 MB).',
        );
      }

      const detected = detectImageFormat(req.body);
      if (!detected) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Unsupported image file. Only valid JPEG, PNG, or WEBP files are allowed.',
        );
      }

      const adminClient = requireAdminClient();
      const objectPath = `menu/${String(Date.now())}-${randomUUID().slice(0, 8)}.${detected.ext}`;

      const { error: uploadError } = await adminClient.storage
        .from('menu-images')
        .upload(objectPath, req.body, {
          contentType: detected.mime,
          upsert: false,
        });

      if (uploadError) {
        throw new HttpError(
          500,
          'INTERNAL_ERROR',
          `Image upload failed: ${uploadError.message}`,
        );
      }

      const { data: urlData } = adminClient.storage
        .from('menu-images')
        .getPublicUrl(objectPath);

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ data: { imagePath: urlData.publicUrl } });
    },
  );

  return router;
}
