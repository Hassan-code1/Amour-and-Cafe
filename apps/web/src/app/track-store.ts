import {
  formatPaiseToInr,
  formatTime12h,
  isBookingStatusActive,
  ORDER_STATUS_LABELS,
  RecentBookingsStorageSchema,
  RESERVATION_STATUS_LABELS,
  type OrderStatus,
  type PublicOrderTrackingDto,
  type PublicReservationTrackingDto,
  type RecentTrackedBooking,
  type ReservationStatus,
  type TrackedBookingDto,
} from '@cafe/shared';
import { createContext, useContext } from 'react';

export const RECENT_BOOKINGS_STORAGE_KEY = 'amour_recent_bookings';
const MAX_RECENT_BOOKINGS = 10;

export interface OpenTrackDrawerOptions {
  code?: string;
  triggerElement?: HTMLElement | null;
}

export interface TrackContextValue {
  recentBookings: readonly RecentTrackedBooking[];
  activeBookings: readonly RecentTrackedBooking[];
  isDrawerOpen: boolean;
  selectedBookingCode: string | null;
  openDrawer: (options?: OpenTrackDrawerOptions) => void;
  closeDrawer: () => void;
  selectBookingCode: (code: string | null) => void;
  recordOrderBooking: (
    order: PublicOrderTrackingDto,
    customerPhone: string,
  ) => void;
  recordReservationBooking: (
    reservation: PublicReservationTrackingDto,
    customerPhone: string,
  ) => void;
  syncBookingFromDto: (
    booking: TrackedBookingDto,
    customerPhone?: string,
  ) => void;
  syncOrderFromPublicDto: (order: PublicOrderTrackingDto) => void;
  syncReservationFromPublicDto: (
    reservation: PublicReservationTrackingDto,
  ) => void;
  dismissBooking: (kind: 'ORDER' | 'RESERVATION', code: string) => void;
}

export const TrackContext = createContext<TrackContextValue | null>(null);

export function useTrack(): TrackContextValue {
  const ctx = useContext(TrackContext);
  if (!ctx) {
    throw new Error('useTrack must be used within a TrackProvider');
  }
  return ctx;
}

export function formatBookingStatusLabel(
  kind: 'ORDER' | 'RESERVATION',
  status: OrderStatus | ReservationStatus,
): string {
  if (kind === 'ORDER') {
    if (status === 'PENDING') {
      return 'Order Placed';
    }
    if (status === 'CONFIRMED') {
      return 'Accepted';
    }
    return ORDER_STATUS_LABELS[status as OrderStatus];
  }
  return RESERVATION_STATUS_LABELS[status as ReservationStatus];
}

export function buildOrderSummaryLabel(order: {
  fulfilmentType: 'PICKUP' | 'DINE_IN';
  tableLabel: string | null;
  totalPaise: number;
  items: readonly { quantity: number }[];
}): string {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const modeLabel =
    order.fulfilmentType === 'DINE_IN'
      ? `Dine-In${order.tableLabel ? ` · ${order.tableLabel}` : ''}`
      : 'Pickup';
  return `${modeLabel} · ${String(itemCount)} ${itemCount === 1 ? 'item' : 'items'} · ${formatPaiseToInr(order.totalPaise)}`;
}

export function buildReservationSummaryLabel(reservation: {
  reservationDate: string;
  slotTime: string;
  partySize: number;
}): string {
  return `${reservation.reservationDate} · ${formatTime12h(reservation.slotTime)} · ${String(reservation.partySize)} ${reservation.partySize === 1 ? 'guest' : 'guests'}`;
}

const EMPTY_BOOKINGS: readonly RecentTrackedBooking[] = [];
const trackListeners = new Set<() => void>();
let cachedRawValue: string | null | undefined;
let cachedBookings: readonly RecentTrackedBooking[] = EMPTY_BOOKINGS;

function notifyTrackListeners(): void {
  for (const listener of trackListeners) {
    listener();
  }
}

export function subscribeRecentBookings(listener: () => void): () => void {
  trackListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      trackListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === RECENT_BOOKINGS_STORAGE_KEY) {
      cachedRawValue = undefined;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    trackListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function getRecentBookingsServerSnapshot(): readonly RecentTrackedBooking[] {
  return EMPTY_BOOKINGS;
}

export function getRecentBookingsSnapshot(): readonly RecentTrackedBooking[] {
  if (typeof window === 'undefined') {
    return EMPTY_BOOKINGS;
  }
  try {
    const raw = window.localStorage.getItem(RECENT_BOOKINGS_STORAGE_KEY);
    if (raw === cachedRawValue) {
      return cachedBookings;
    }
    cachedRawValue = raw;
    if (!raw) {
      cachedBookings = EMPTY_BOOKINGS;
      return cachedBookings;
    }
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = RecentBookingsStorageSchema.safeParse(parsedJson);
    cachedBookings = parsed.success ? parsed.data : EMPTY_BOOKINGS;
    return cachedBookings;
  } catch {
    cachedRawValue = null;
    cachedBookings = EMPTY_BOOKINGS;
    return cachedBookings;
  }
}

export function writeRecentBookings(
  bookings: readonly RecentTrackedBooking[],
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const trimmed = bookings.slice(0, MAX_RECENT_BOOKINGS);
    if (trimmed.length === 0) {
      window.localStorage.removeItem(RECENT_BOOKINGS_STORAGE_KEY);
      cachedRawValue = null;
      cachedBookings = EMPTY_BOOKINGS;
    } else {
      const serialized = JSON.stringify(trimmed);
      window.localStorage.setItem(RECENT_BOOKINGS_STORAGE_KEY, serialized);
      cachedRawValue = serialized;
      cachedBookings = trimmed;
    }
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
  notifyTrackListeners();
}

export function upsertRecentBooking(entry: RecentTrackedBooking): void {
  const existing = getRecentBookingsSnapshot();
  const filtered = existing.filter(
    (item) => !(item.kind === entry.kind && item.code === entry.code),
  );
  writeRecentBookings([entry, ...filtered]);
}

export function removeRecentBooking(
  kind: 'ORDER' | 'RESERVATION',
  code: string,
): void {
  const existing = getRecentBookingsSnapshot();
  const next = existing.filter(
    (item) => !(item.kind === kind && item.code === code),
  );
  writeRecentBookings(next);
}

export function filterActiveBookings(
  bookings: readonly RecentTrackedBooking[],
): readonly RecentTrackedBooking[] {
  return bookings.filter((item) => isBookingStatusActive(item.kind, item.status));
}
