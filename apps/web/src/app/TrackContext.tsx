import type {
  PublicOrderTrackingDto,
  PublicReservationTrackingDto,
  RecentTrackedBooking,
  TrackedBookingDto,
} from '@cafe/shared';
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  buildOrderSummaryLabel,
  buildReservationSummaryLabel,
  filterActiveBookings,
  getRecentBookingsServerSnapshot,
  getRecentBookingsSnapshot,
  removeRecentBooking,
  subscribeRecentBookings,
  TrackContext,
  upsertRecentBooking,
  type OpenTrackDrawerOptions,
} from './track-store';

export function TrackProvider({ children }: { children: ReactNode }) {
  const recentBookings = useSyncExternalStore(
    subscribeRecentBookings,
    getRecentBookingsSnapshot,
    getRecentBookingsServerSnapshot,
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedBookingCode, setSelectedBookingCode] = useState<string | null>(
    null,
  );
  const triggerRef = useRef<HTMLElement | null>(null);

  const activeBookings = useMemo(
    () => filterActiveBookings(recentBookings),
    [recentBookings],
  );

  const openDrawer = useCallback((options?: OpenTrackDrawerOptions) => {
    if (options?.triggerElement) {
      triggerRef.current = options.triggerElement;
    }
    if (options?.code !== undefined) {
      setSelectedBookingCode(options.code);
    }
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => {
        trigger.focus();
      });
    }
  }, []);

  const selectBookingCode = useCallback((code: string | null) => {
    setSelectedBookingCode(code);
  }, []);

  const recordOrderBooking = useCallback(
    (order: PublicOrderTrackingDto, customerPhone: string) => {
      const entry: RecentTrackedBooking = {
        kind: 'ORDER',
        code: order.orderNumber,
        trackingToken: order.trackingToken,
        customerPhone: customerPhone.trim(),
        customerName: order.customerName,
        status: order.status,
        createdAt: order.createdAt,
        summaryLabel: buildOrderSummaryLabel(order),
      };
      upsertRecentBooking(entry);
    },
    [],
  );

  const recordReservationBooking = useCallback(
    (reservation: PublicReservationTrackingDto, customerPhone: string) => {
      const entry: RecentTrackedBooking = {
        kind: 'RESERVATION',
        code: reservation.confirmationCode,
        trackingToken: reservation.trackingToken,
        customerPhone: customerPhone.trim(),
        customerName: reservation.customerName,
        status: reservation.status,
        createdAt: reservation.createdAt,
        summaryLabel: buildReservationSummaryLabel(reservation),
      };
      upsertRecentBooking(entry);
    },
    [],
  );

  const syncBookingFromDto = useCallback(
    (booking: TrackedBookingDto, customerPhone?: string) => {
      const current = getRecentBookingsSnapshot();
      const existing = current.find(
        (item) => item.kind === booking.kind && item.code === booking.code,
      );
      const resolvedPhone = customerPhone?.trim() || existing?.customerPhone;
      if (!resolvedPhone) {
        return;
      }

      const updated: RecentTrackedBooking =
        booking.kind === 'ORDER'
          ? {
              kind: 'ORDER',
              code: booking.code,
              trackingToken: booking.trackingToken,
              customerPhone: resolvedPhone,
              customerName: booking.customerName,
              status: booking.status,
              createdAt: booking.createdAt,
              summaryLabel: buildOrderSummaryLabel(booking),
            }
          : {
              kind: 'RESERVATION',
              code: booking.code,
              trackingToken: booking.trackingToken,
              customerPhone: resolvedPhone,
              customerName: booking.customerName,
              status: booking.status,
              createdAt: booking.createdAt,
              summaryLabel: buildReservationSummaryLabel(booking),
            };

      if (
        existing &&
        existing.status === updated.status &&
        existing.summaryLabel === updated.summaryLabel &&
        existing.customerName === updated.customerName &&
        existing.customerPhone === updated.customerPhone
      ) {
        return;
      }

      upsertRecentBooking(updated);
    },
    [],
  );

  const syncOrderFromPublicDto = useCallback(
    (order: PublicOrderTrackingDto) => {
      const current = getRecentBookingsSnapshot();
      const existing = current.find(
        (item) => item.kind === 'ORDER' && item.code === order.orderNumber,
      );
      if (!existing) {
        return;
      }
      const updated: RecentTrackedBooking = {
        ...existing,
        trackingToken: order.trackingToken,
        customerName: order.customerName,
        status: order.status,
        summaryLabel: buildOrderSummaryLabel(order),
      };
      if (
        existing.status === updated.status &&
        existing.summaryLabel === updated.summaryLabel &&
        existing.customerName === updated.customerName
      ) {
        return;
      }
      upsertRecentBooking(updated);
    },
    [],
  );

  const syncReservationFromPublicDto = useCallback(
    (reservation: PublicReservationTrackingDto) => {
      const current = getRecentBookingsSnapshot();
      const existing = current.find(
        (item) =>
          item.kind === 'RESERVATION' &&
          item.code === reservation.confirmationCode,
      );
      if (!existing) {
        return;
      }
      const updated: RecentTrackedBooking = {
        ...existing,
        trackingToken: reservation.trackingToken,
        customerName: reservation.customerName,
        status: reservation.status,
        summaryLabel: buildReservationSummaryLabel(reservation),
      };
      if (
        existing.status === updated.status &&
        existing.summaryLabel === updated.summaryLabel &&
        existing.customerName === updated.customerName
      ) {
        return;
      }
      upsertRecentBooking(updated);
    },
    [],
  );

  const dismissBooking = useCallback(
    (kind: 'ORDER' | 'RESERVATION', code: string) => {
      removeRecentBooking(kind, code);
      setSelectedBookingCode((prev) => (prev === code ? null : prev));
    },
    [],
  );

  const value = useMemo(
    () => ({
      recentBookings,
      activeBookings,
      isDrawerOpen,
      selectedBookingCode,
      openDrawer,
      closeDrawer,
      selectBookingCode,
      recordOrderBooking,
      recordReservationBooking,
      syncBookingFromDto,
      syncOrderFromPublicDto,
      syncReservationFromPublicDto,
      dismissBooking,
    }),
    [
      recentBookings,
      activeBookings,
      isDrawerOpen,
      selectedBookingCode,
      openDrawer,
      closeDrawer,
      selectBookingCode,
      recordOrderBooking,
      recordReservationBooking,
      syncBookingFromDto,
      syncOrderFromPublicDto,
      syncReservationFromPublicDto,
      dismissBooking,
    ],
  );

  return (
    <TrackContext.Provider value={value}>{children}</TrackContext.Provider>
  );
}
