import {
  AdminAnalyticsResponseSchema,
  ApiErrorResponseSchema,
  ManagerRosterResponseSchema,
  ManagerSingleResponseSchema,
  StaffMenuListResponseSchema,
  StaffMenuSingleResponseSchema,
  StaffOrderSingleResponseSchema,
  StaffOrdersListResponseSchema,
  StaffProfileResponseSchema,
  StaffReservationSingleResponseSchema,
  StaffReservationsListResponseSchema,
  UploadedImageResponseSchema,
  type AdminAnalyticsDataDto,
  type AnalyticsTimeframe,
  type CreateManagerRequestDto,
  type CreateStaffMenuItemRequestDto,
  type StaffMenuItemDto,
  type StaffOrderDto,
  type StaffOrderStatus,
  type StaffProfileDto,
  type StaffReservationDto,
  type StaffReservationStatus,
  type UpdateStaffMenuItemRequestDto,
} from '@cafe/shared';
import { ApiRequestError } from './api';
import { getSupabaseBrowserClient } from './supabase';

const rawBaseUrl: string = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const trimmedBaseUrl = (rawBaseUrl || '/api/v1').replace(/\/+$/, '');
const API_BASE_URL =
  trimmedBaseUrl.startsWith('http') && !trimmedBaseUrl.endsWith('/api/v1')
    ? `${trimmedBaseUrl}/api/v1`
    : trimmedBaseUrl;

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new ApiRequestError(
      500,
      'INTERNAL_ERROR',
      'Supabase authentication is not configured in this environment.',
    );
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new ApiRequestError(
      401,
      'UNAUTHORIZED',
      'Your staff session has expired. Please sign in again.',
    );
  }
  return data.session.access_token;
}

async function parseError(
  response: Response,
  fallbackMessage: string,
): Promise<ApiRequestError> {
  try {
    const raw: unknown = await response.json();
    const parsed = ApiErrorResponseSchema.safeParse(raw);
    if (parsed.success) {
      return new ApiRequestError(
        response.status,
        parsed.data.error.code,
        parsed.data.error.message,
        parsed.data.error.details,
      );
    }
  } catch {
    // Ignore non-JSON body
  }
  return new ApiRequestError(
    response.status,
    'INTERNAL_ERROR',
    `${fallbackMessage} (${String(response.status)})`,
  );
}

async function adminFetch(
  path: string,
  init: RequestInit = {},
  explicitToken?: string,
): Promise<Response> {
  const token = explicitToken ?? (await getAccessToken());
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);

  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
}

export async function fetchMyStaffProfile(
  explicitToken?: string,
): Promise<StaffProfileDto> {
  const response = await adminFetch('/admin/staff/me', { method: 'GET' }, explicitToken);
  if (!response.ok) {
    throw await parseError(response, 'Unable to verify staff account');
  }
  const raw: unknown = await response.json();
  const parsed = StaffProfileResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected staff profile payload');
  }
  return parsed.data.data;
}

export async function fetchAdminAnalytics(params: {
  timeframe: AnalyticsTimeframe;
  search?: string;
  status?: string;
}): Promise<AdminAnalyticsDataDto> {
  const query = new URLSearchParams({ timeframe: params.timeframe });
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.status?.trim()) {
    query.set('status', params.status.trim());
  }
  const response = await adminFetch(`/admin/analytics?${query.toString()}`, {
    method: 'GET',
  });
  if (!response.ok) {
    throw await parseError(response, 'Unable to load website analytics');
  }
  const raw: unknown = await response.json();
  const parsed = AdminAnalyticsResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected analytics response payload');
  }
  return parsed.data.data;
}

export async function fetchManagerRoster(): Promise<StaffProfileDto[]> {
  const response = await adminFetch('/admin/managers', { method: 'GET' });
  if (!response.ok) {
    throw await parseError(response, 'Unable to load manager roster');
  }
  const raw: unknown = await response.json();
  const parsed = ManagerRosterResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected manager roster payload');
  }
  return parsed.data.data;
}

export async function createManagerAccount(
  payload: CreateManagerRequestDto,
): Promise<StaffProfileDto> {
  const response = await adminFetch('/admin/managers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseError(response, 'Unable to create manager account');
  }
  const raw: unknown = await response.json();
  const parsed = ManagerSingleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected manager creation payload');
  }
  return parsed.data.data;
}

export async function toggleManagerStatus(
  managerId: string,
  isActive: boolean,
): Promise<StaffProfileDto> {
  const response = await adminFetch(
    `/admin/managers/${encodeURIComponent(managerId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    },
  );
  if (!response.ok) {
    throw await parseError(response, 'Unable to update manager access');
  }
  const raw: unknown = await response.json();
  const parsed = ManagerSingleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected manager update payload');
  }
  return parsed.data.data;
}

export async function fetchOpsOrders(
  search?: string,
  signal?: AbortSignal,
): Promise<StaffOrderDto[]> {
  const query = search?.trim()
    ? `?search=${encodeURIComponent(search.trim())}`
    : '';
  const response = await adminFetch(`/admin/ops/orders${query}`, {
    method: 'GET',
    signal,
  });
  if (!response.ok) {
    throw await parseError(response, 'Unable to load today orders');
  }
  const raw: unknown = await response.json();
  const parsed = StaffOrdersListResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected orders response payload');
  }
  return parsed.data.data;
}

export async function updateOpsOrderStatus(
  orderId: string,
  status: StaffOrderStatus,
  cancelReason?: string | null,
): Promise<StaffOrderDto> {
  const response = await adminFetch(
    `/admin/ops/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, cancelReason: cancelReason ?? null }),
    },
  );
  if (!response.ok) {
    throw await parseError(response, 'Unable to update order status');
  }
  const raw: unknown = await response.json();
  const parsed = StaffOrderSingleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected order update payload');
  }
  return parsed.data.data;
}

export async function fetchOpsReservations(
  date: string,
): Promise<StaffReservationDto[]> {
  const response = await adminFetch(
    `/admin/ops/reservations?date=${encodeURIComponent(date)}`,
    { method: 'GET' },
  );
  if (!response.ok) {
    throw await parseError(response, 'Unable to load table reservations');
  }
  const raw: unknown = await response.json();
  const parsed = StaffReservationsListResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected reservations response payload');
  }
  return parsed.data.data;
}

export async function updateOpsReservationStatus(
  reservationId: string,
  status: StaffReservationStatus,
): Promise<StaffReservationDto> {
  const response = await adminFetch(
    `/admin/ops/reservations/${encodeURIComponent(reservationId)}/status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    },
  );
  if (!response.ok) {
    throw await parseError(response, 'Unable to update reservation status');
  }
  const raw: unknown = await response.json();
  const parsed = StaffReservationSingleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected reservation update payload');
  }
  return parsed.data.data;
}

export async function fetchOpsMenu(): Promise<StaffMenuItemDto[]> {
  const response = await adminFetch('/admin/ops/menu', { method: 'GET' });
  if (!response.ok) {
    throw await parseError(response, 'Unable to load menu inventory');
  }
  const raw: unknown = await response.json();
  const parsed = StaffMenuListResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected menu inventory payload');
  }
  return parsed.data.data;
}

export async function createOpsMenuItem(
  payload: CreateStaffMenuItemRequestDto,
): Promise<StaffMenuItemDto> {
  const response = await adminFetch('/admin/ops/menu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseError(response, 'Unable to create menu item');
  }
  const raw: unknown = await response.json();
  const parsed = StaffMenuSingleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected menu creation payload');
  }
  return parsed.data.data;
}

export async function updateOpsMenuItem(
  itemId: string,
  payload: UpdateStaffMenuItemRequestDto,
): Promise<StaffMenuItemDto> {
  const response = await adminFetch(
    `/admin/ops/menu/${encodeURIComponent(itemId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    throw await parseError(response, 'Unable to update menu item');
  }
  const raw: unknown = await response.json();
  const parsed = StaffMenuSingleResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected menu update payload');
  }
  return parsed.data.data;
}

export async function uploadOpsMenuImage(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const response = await adminFetch('/admin/ops/menu/upload-image', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: buffer,
  });
  if (!response.ok) {
    throw await parseError(response, 'Unable to upload menu photo');
  }
  const raw: unknown = await response.json();
  const parsed = UploadedImageResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected upload response payload');
  }
  return parsed.data.data.imagePath;
}
