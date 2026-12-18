import {
  ApiErrorResponseSchema,
  HealthResponseSchema,
  MenuCatalogResponseSchema,
  MenuItemDetailResponseSchema,
  PublicOrderResponseSchema,
  PublicReservationResponseSchema,
  PublicSettingsResponseSchema,
  ReservationAvailabilityResponseSchema,
  ReservationConflictDetailsSchema,
  TrackedBookingResponseSchema,
  type CreateOrderRequestDto,
  type CreateReservationRequestDto,
  type HealthCheckData,
  type MenuCatalogDto,
  type MenuFilterQuery,
  type MenuItemDto,
  type PublicCafeSettingsDto,
  type PublicOrderTrackingDto,
  type PublicReservationTrackingDto,
  type ReservationAvailabilityDto,
  type ReservationConflictDetailsDto,
  type TrackedBookingDto,
} from '@cafe/shared';

const rawBaseUrl: string = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const trimmedBaseUrl = (rawBaseUrl || '/api/v1').replace(/\/+$/, '');
const API_BASE_URL =
  trimmedBaseUrl.startsWith('http') && !trimmedBaseUrl.endsWith('/api/v1')
    ? `${trimmedBaseUrl}/api/v1`
    : trimmedBaseUrl;

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function parseApiError(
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
    // Ignore non-JSON error body
  }
  return new ApiRequestError(
    response.status,
    'INTERNAL_ERROR',
    `${fallbackMessage} (${String(response.status)})`,
  );
}

export async function fetchApiHealth(
  signal?: AbortSignal,
): Promise<HealthCheckData> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
    ...(signal ? { signal } : {}),
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${String(response.status)}`);
  }

  const raw: unknown = await response.json();
  const parsed = HealthResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected health response payload');
  }

  return parsed.data.data;
}

export async function fetchPublicSettings(
  signal?: AbortSignal,
): Promise<PublicCafeSettingsDto> {
  const response = await fetch(`${API_BASE_URL}/public/settings`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
    ...(signal ? { signal } : {}),
  });

  if (!response.ok) {
    throw new Error(
      `Public settings request failed with status ${String(response.status)}`,
    );
  }

  const raw: unknown = await response.json();
  const parsed = PublicSettingsResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected public settings response payload');
  }

  return parsed.data.data;
}

export async function fetchPublicMenu(
  filters: MenuFilterQuery = {},
  signal?: AbortSignal,
): Promise<MenuCatalogDto> {
  const params = new URLSearchParams();
  if (filters.category) {
    params.set('category', filters.category);
  }
  if (filters.search) {
    params.set('search', filters.search);
  }
  if (filters.dietary) {
    params.set('dietary', filters.dietary);
  }

  const query = params.toString();
  const url = query ? `${API_BASE_URL}/menu?${query}` : `${API_BASE_URL}/menu`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
    ...(signal ? { signal } : {}),
  });

  if (!response.ok) {
    throw new Error(
      `Menu request failed with status ${String(response.status)}`,
    );
  }

  const raw: unknown = await response.json();
  const parsed = MenuCatalogResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected menu catalog response payload');
  }

  return parsed.data.data;
}

export async function fetchPublicMenuItem(
  slug: string,
  signal?: AbortSignal,
): Promise<MenuItemDto> {
  const response = await fetch(
    `${API_BASE_URL}/menu/${encodeURIComponent(slug)}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Menu item request failed with status ${String(response.status)}`,
    );
  }

  const raw: unknown = await response.json();
  const parsed = MenuItemDetailResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected menu item response payload');
  }

  return parsed.data.data;
}

export async function createGuestOrder(
  payload: CreateOrderRequestDto,
  signal?: AbortSignal,
): Promise<PublicOrderTrackingDto> {
  const response = await fetch(`${API_BASE_URL}/orders`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    ...(signal ? { signal } : {}),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to submit order');
  }

  const raw: unknown = await response.json();
  const parsed = PublicOrderResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected order confirmation payload');
  }

  return parsed.data.data;
}

export async function fetchTrackedOrder(
  trackingToken: string,
  signal?: AbortSignal,
): Promise<PublicOrderTrackingDto> {
  const response = await fetch(
    `${API_BASE_URL}/orders/track/${encodeURIComponent(trackingToken)}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to load order tracking');
  }

  const raw: unknown = await response.json();
  const parsed = PublicOrderResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected order tracking response payload');
  }

  return parsed.data.data;
}

export function parseReservationConflictDetails(
  details: unknown,
): ReservationConflictDetailsDto | null {
  const parsed = ReservationConflictDetailsSchema.safeParse(details);
  return parsed.success ? parsed.data : null;
}

export async function fetchReservationAvailability(
  params: { date: string; partySize: number },
  signal?: AbortSignal,
): Promise<ReservationAvailabilityDto> {
  const search = new URLSearchParams({
    date: params.date,
    partySize: String(params.partySize),
  });

  const response = await fetch(
    `${API_BASE_URL}/reservations/availability?${search.toString()}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to load reservation slots');
  }

  const raw: unknown = await response.json();
  const parsed = ReservationAvailabilityResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected reservation availability payload');
  }

  return parsed.data.data;
}

export async function createReservation(
  payload: CreateReservationRequestDto,
  signal?: AbortSignal,
): Promise<PublicReservationTrackingDto> {
  const response = await fetch(`${API_BASE_URL}/reservations`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    ...(signal ? { signal } : {}),
  });

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to confirm reservation');
  }

  const raw: unknown = await response.json();
  const parsed = PublicReservationResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected reservation confirmation payload');
  }

  return parsed.data.data;
}

export async function fetchTrackedReservation(
  trackingToken: string,
  signal?: AbortSignal,
): Promise<PublicReservationTrackingDto> {
  const response = await fetch(
    `${API_BASE_URL}/reservations/track/${encodeURIComponent(trackingToken)}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to load reservation details');
  }

  const raw: unknown = await response.json();
  const parsed = PublicReservationResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected reservation tracking response payload');
  }

  return parsed.data.data;
}

export async function cancelTrackedReservation(
  trackingToken: string,
  signal?: AbortSignal,
): Promise<PublicReservationTrackingDto> {
  const response = await fetch(
    `${API_BASE_URL}/reservations/track/${encodeURIComponent(trackingToken)}/cancel`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to cancel reservation');
  }

  const raw: unknown = await response.json();
  const parsed = PublicReservationResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected reservation cancellation response payload');
  }

  return parsed.data.data;
}


export async function lookupTrackedBooking(
  code: string,
  phone: string,
  signal?: AbortSignal,
): Promise<TrackedBookingDto> {
  const search = new URLSearchParams({ phone: phone.trim() });
  const normalizedCode = code.trim().toUpperCase();
  const response = await fetch(
    `${API_BASE_URL}/track/${encodeURIComponent(normalizedCode)}?${search.toString()}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw await parseApiError(
      response,
      'Unable to find a booking with those details',
    );
  }

  const raw: unknown = await response.json();
  const parsed = TrackedBookingResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected booking tracking response payload');
  }

  return parsed.data.data;
}

export async function cancelTrackedBooking(
  code: string,
  phone: string,
  signal?: AbortSignal,
): Promise<TrackedBookingDto> {
  const normalizedCode = code.trim().toUpperCase();
  const response = await fetch(
    `${API_BASE_URL}/track/${encodeURIComponent(normalizedCode)}/cancel`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ phone: phone.trim() }),
      ...(signal ? { signal } : {}),
    },
  );

  if (!response.ok) {
    throw await parseApiError(response, 'Unable to cancel booking');
  }

  const raw: unknown = await response.json();
  const parsed = TrackedBookingResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Unexpected booking cancellation response payload');
  }

  return parsed.data.data;
}
