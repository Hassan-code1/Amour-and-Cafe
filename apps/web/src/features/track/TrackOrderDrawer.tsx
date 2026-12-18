import {
  formatPaiseToInr,
  formatTime12h,
  normalizeTrackCode,
  type OrderStatus,
  type RecentTrackedBooking,
  type TrackedBookingDto,
} from '@cafe/shared';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import { usePublicSettings } from '../../app/public-settings-store';
import {
  formatBookingStatusLabel,
  useTrack,
} from '../../app/track-store';
import { Button } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { trapFocusKeyDown } from '../../components/ui/focus-utils';
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  SearchIcon,
  UsersIcon,
} from '../../components/ui/Icons';
import {
  ApiRequestError,
  cancelTrackedBooking,
  lookupTrackedBooking,
} from '../../lib/api';
import { formatCalendarDateLabel } from '../reservations/date-utils';

const ORDER_PROGRESS_STEPS: readonly { status: OrderStatus; label: string }[] = [
  { status: 'PENDING', label: 'Order Placed' },
  { status: 'CONFIRMED', label: 'Accepted' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'READY', label: 'Ready' },
  { status: 'COMPLETED', label: 'Completed' },
];

function formatDateTimeInCafeTz(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function TrackBookingPanel({
  initialCode = '',
  compact = false,
}: {
  initialCode?: string;
  compact?: boolean;
}) {
  const { settings } = usePublicSettings();
  const {
    recentBookings,
    selectedBookingCode,
    selectBookingCode,
    syncBookingFromDto,
    dismissBooking,
  } = useTrack();

  const resolvedInitialCode = initialCode || selectedBookingCode || '';
  const initialSavedMatch = resolvedInitialCode
    ? recentBookings.find(
        (entry) =>
          entry.code.toUpperCase() === resolvedInitialCode.toUpperCase(),
      )
    : undefined;

  const [codeInput, setCodeInput] = useState(resolvedInitialCode);
  const [phoneInput, setPhoneInput] = useState(
    initialSavedMatch?.customerPhone ?? '',
  );
  const [activePhoneForActions, setActivePhoneForActions] = useState('');

  const [tracked, setTracked] = useState<TrackedBookingDto | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccessMessage, setCancelSuccessMessage] = useState<
    string | null
  >(null);

  const autoLookedUpKeyRef = useRef<string | null>(null);

  const performLookup = useCallback(
    async (codeToLookup: string, phoneToUse: string) => {
      const normalizedCode = normalizeTrackCode(codeToLookup);
      const trimmedPhone = phoneToUse.trim();
      if (!normalizedCode || !trimmedPhone) {
        setLookupError(
          'Please enter both your booking code (AMR-... or TBL-...) and mobile number.',
        );
        return;
      }

      setIsSearching(true);
      setLookupError(null);
      setCancelError(null);
      setCancelSuccessMessage(null);
      setConfirmingCancel(false);

      try {
        const result = await lookupTrackedBooking(normalizedCode, trimmedPhone);
        autoLookedUpKeyRef.current = `${result.code.toUpperCase()}::${trimmedPhone}`;
        setTracked(result);
        setActivePhoneForActions(trimmedPhone);
        selectBookingCode(result.code);
        syncBookingFromDto(result, trimmedPhone);
      } catch (err: unknown) {
        setTracked(null);
        if (err instanceof ApiRequestError) {
          setLookupError(err.message);
        } else if (err instanceof Error) {
          setLookupError(err.message);
        } else {
          setLookupError('Unable to locate that booking right now.');
        }
      } finally {
        setIsSearching(false);
      }
    },
    [selectBookingCode, syncBookingFromDto],
  );

  // Auto-fetch saved booking status once when opened/mounted with a target code
  useEffect(() => {
    const targetCode = initialCode || selectedBookingCode;
    if (!targetCode) {
      return;
    }
    const matchingSaved = recentBookings.find(
      (entry) => entry.code.toUpperCase() === targetCode.toUpperCase(),
    );
    if (!matchingSaved) {
      return;
    }
    const lookupKey = `${matchingSaved.code.toUpperCase()}::${matchingSaved.customerPhone}`;
    if (autoLookedUpKeyRef.current === lookupKey) {
      return;
    }
    autoLookedUpKeyRef.current = lookupKey;

    const controller = new AbortController();
    lookupTrackedBooking(
      matchingSaved.code,
      matchingSaved.customerPhone,
      controller.signal,
    ).then(
      (result) => {
        setCodeInput(result.code);
        setPhoneInput(matchingSaved.customerPhone);
        setTracked(result);
        setActivePhoneForActions(matchingSaved.customerPhone);
        setLookupError(null);
        syncBookingFromDto(result, matchingSaved.customerPhone);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setLookupError(
          err instanceof Error
            ? err.message
            : 'Unable to locate that booking right now.',
        );
      },
    );

    return () => {
      controller.abort();
    };
  }, [initialCode, selectedBookingCode, recentBookings, syncBookingFromDto]);

  const handleSavedBookingClick = (entry: RecentTrackedBooking) => {
    setCodeInput(entry.code);
    setPhoneInput(entry.customerPhone);
    void performLookup(entry.code, entry.customerPhone);
  };

  const handleManualSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    void performLookup(codeInput, phoneInput);
  };

  const handleConfirmCancellation = async () => {
    if (!tracked || !activePhoneForActions || isCancelling) {
      return;
    }

    setIsCancelling(true);
    setCancelError(null);
    setCancelSuccessMessage(null);

    try {
      const updated = await cancelTrackedBooking(
        tracked.code,
        activePhoneForActions,
      );
      setTracked(updated);
      setConfirmingCancel(false);
      syncBookingFromDto(updated, activePhoneForActions);
      setCancelSuccessMessage(
        updated.kind === 'ORDER'
          ? `Order ${updated.code} has been cancelled.`
          : `Reservation ${updated.code} has been cancelled and your seats have been released.`,
      );
    } catch (err: unknown) {
      if (err instanceof ApiRequestError) {
        setCancelError(err.message);
      } else if (err instanceof Error) {
        setCancelError(err.message);
      } else {
        setCancelError('Unable to cancel booking right now.');
      }
    } finally {
      setIsCancelling(false);
    }
  };

  const activeOrderStepIndex =
    tracked?.kind === 'ORDER'
      ? ORDER_PROGRESS_STEPS.findIndex((step) => step.status === tracked.status)
      : -1;

  return (
    <div className="space-y-6">
      {recentBookings.length > 0 && (
        <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/45 p-4">
          <div className="flex items-center justify-between gap-2">
            <Eyebrow tone="oxblood">Saved on This Device</Eyebrow>
            <span className="text-[11px] font-medium tabular-nums text-charcoal-olive/80">
              {String(recentBookings.length)} saved
            </span>
          </div>

          <ul className="mt-3 m-0 list-none space-y-2 p-0">
            {recentBookings.map((entry) => {
              const isSelected = tracked?.code === entry.code;
              return (
                <li
                  key={`${entry.kind}-${entry.code}`}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-[2px] border p-3 transition-colors ${
                    isSelected
                      ? 'border-oxblood bg-parchment'
                      : 'border-olive-nocturne/15 bg-parchment/85'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-oxblood">
                        {entry.kind === 'ORDER' ? 'Order' : 'Table'}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-olive-nocturne">
                        {entry.code}
                      </span>
                      <span className="rounded-[2px] border border-aged-brass/70 bg-limestone/65 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-olive-nocturne">
                        {formatBookingStatusLabel(entry.kind, entry.status)}
                      </span>
                    </div>
                    <p className="mt-1 m-0 truncate text-xs text-charcoal-olive">
                      {entry.summaryLabel}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleSavedBookingClick(entry);
                      }}
                      className="min-h-[38px] cursor-pointer rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3 py-1.5 text-xs font-semibold text-olive-nocturne transition-colors hover:border-olive-nocturne hover:bg-limestone/60"
                    >
                      Check Status
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dismissBooking(entry.kind, entry.code);
                      }}
                      aria-label={`Remove ${entry.code} from saved list`}
                      className="inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/20 text-charcoal-olive/75 hover:border-oxblood/40 hover:text-oxblood"
                    >
                      <CloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <form
        onSubmit={handleManualSubmit}
        noValidate
        className="rounded-[2px] border border-olive-nocturne/20 bg-parchment p-5"
      >
        <Eyebrow tone="oxblood">Manual Lookup</Eyebrow>
        <h3 className="mt-1.5 m-0 font-display text-2xl font-medium text-olive-nocturne">
          Find an Order or Reservation
        </h3>
        <p className="mt-1 m-0 text-xs leading-relaxed text-charcoal-olive/85">
          Enter your order number (e.g. AMR-...) or reservation confirmation
          code (TBL-...) along with the mobile number used at booking.
        </p>

        <div
          className={`mt-4 grid grid-cols-1 gap-4 ${compact ? '' : 'sm:grid-cols-2'}`}
        >
          <div>
            <label
              htmlFor={compact ? 'drawer-track-code' : 'page-track-code'}
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
            >
              Booking / Order Code
            </label>
            <input
              id={compact ? 'drawer-track-code' : 'page-track-code'}
              name="code"
              type="text"
              value={codeInput}
              onChange={(event) => {
                setCodeInput(event.target.value.toUpperCase());
              }}
              placeholder="AMR-... or TBL-..."
              className="mt-1.5 min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm tabular-nums uppercase text-olive-nocturne focus:border-oxblood focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={compact ? 'drawer-track-phone' : 'page-track-phone'}
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
            >
              Mobile Number
            </label>
            <input
              id={compact ? 'drawer-track-phone' : 'page-track-phone'}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phoneInput}
              onChange={(event) => {
                setPhoneInput(event.target.value);
              }}
              placeholder="10-digit mobile or +91..."
              className="mt-1.5 min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm tabular-nums text-olive-nocturne focus:border-oxblood focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSearching}
            className="w-full sm:w-auto"
          >
            <SearchIcon className="h-4 w-4" />
            <span>{isSearching ? 'Looking up...' : 'Track Booking'}</span>
          </Button>
        </div>
      </form>

      {lookupError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[2px] border border-oxblood/45 bg-oxblood/10 p-4 text-sm text-oxblood"
        >
          <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="m-0 font-medium">{lookupError}</p>
        </div>
      )}

      {cancelSuccessMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-[2px] border border-olive-nocturne/30 bg-limestone/60 p-4 text-sm text-olive-nocturne"
        >
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
          <p className="m-0 font-medium">{cancelSuccessMessage}</p>
        </div>
      )}

      {tracked && (
        <div className="rounded-[2px] border border-olive-nocturne/25 bg-limestone/40 p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-olive-nocturne/15 pb-4">
            <div>
              <Eyebrow tone="oxblood">
                {tracked.kind === 'ORDER'
                  ? 'Order Status'
                  : 'Table Reservation'}
              </Eyebrow>
              <h4 className="mt-1 m-0 font-display text-3xl font-medium tabular-nums text-olive-nocturne">
                {tracked.code}
              </h4>
              <p className="mt-1 m-0 text-xs text-charcoal-olive">
                Guest: <strong className="text-olive-nocturne">{tracked.customerName}</strong>
              </p>
            </div>

            <span
              className={`rounded-[2px] border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] ${
                tracked.status === 'CANCELLED'
                  ? 'border-oxblood/45 bg-oxblood/10 text-oxblood'
                  : 'border-olive-nocturne/30 bg-olive-nocturne text-parchment'
              }`}
            >
              {formatBookingStatusLabel(tracked.kind, tracked.status)}
            </span>
          </div>

          {tracked.kind === 'ORDER' ? (
            <>
              {tracked.status !== 'CANCELLED' && (
                <ol
                  aria-label="Order progress"
                  className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-5"
                >
                  {ORDER_PROGRESS_STEPS.map((step, index) => {
                    const isCompleted = index <= activeOrderStepIndex;
                    const isCurrent = step.status === tracked.status;
                    return (
                      <li
                        key={step.status}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`rounded-[2px] border px-2.5 py-2 text-xs ${
                          isCurrent
                            ? 'border-oxblood bg-oxblood font-semibold text-parchment'
                            : isCompleted
                              ? 'border-olive-nocturne/40 bg-olive-nocturne text-parchment'
                              : 'border-olive-nocturne/15 bg-parchment text-charcoal-olive/70'
                        }`}
                      >
                        {step.label}
                      </li>
                    );
                  })}
                </ol>
              )}

              <dl className="m-0 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                    Fulfilment
                  </dt>
                  <dd className="mt-1 m-0 text-sm font-medium text-olive-nocturne">
                    {tracked.fulfilmentType === 'DINE_IN'
                      ? `Dine-In${tracked.tableLabel ? ` · Table ${tracked.tableLabel}` : ''}`
                      : 'Counter Pickup · Pay at counter'}
                  </dd>
                </div>
                {tracked.estimatedReadyAt && tracked.status !== 'CANCELLED' && (
                  <div>
                    <dt className="font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                      Estimated Ready
                    </dt>
                    <dd className="mt-1 m-0 text-sm font-medium tabular-nums text-olive-nocturne">
                      {formatDateTimeInCafeTz(
                        tracked.estimatedReadyAt,
                        settings.timezone,
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="border-t border-olive-nocturne/15 pt-4">
                <p className="m-0 text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne">
                  Items
                </p>
                <ul className="mt-2.5 m-0 list-none divide-y divide-olive-nocturne/10 p-0 text-sm">
                  {tracked.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-2"
                    >
                      <div>
                        <span className="font-medium text-olive-nocturne">
                          {String(item.quantity)} × {item.itemNameSnapshot}
                        </span>
                        {item.selectedOptionsSnapshot.length > 0 && (
                          <p className="mt-0.5 m-0 text-xs text-charcoal-olive/80">
                            {item.selectedOptionsSnapshot
                              .map((opt) => opt.optionName)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-olive-nocturne">
                        {formatPaiseToInr(item.lineTotalPaise)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex items-baseline justify-between border-t border-olive-nocturne/15 pt-3 text-sm font-semibold text-olive-nocturne">
                  <span>Total Due at Counter</span>
                  <span className="tabular-nums">
                    {formatPaiseToInr(tracked.totalPaise)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <dl className="m-0 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                    Date
                  </dt>
                  <dd className="mt-1 m-0 font-semibold text-olive-nocturne">
                    {formatCalendarDateLabel(tracked.reservationDate)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                    Seating Time
                  </dt>
                  <dd className="mt-1 m-0 font-semibold tabular-nums text-olive-nocturne">
                    {formatTime12h(tracked.slotTime)} (
                    {String(tracked.durationMinutes)} min)
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <UsersIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                    Party Size
                  </dt>
                  <dd className="mt-1 m-0 font-semibold tabular-nums text-olive-nocturne">
                    {String(tracked.partySize)}{' '}
                    {tracked.partySize === 1 ? 'Guest' : 'Guests'}
                  </dd>
                </div>
              </div>
            </dl>
          )}

          <div className="border-t border-olive-nocturne/15 pt-4">
            {cancelError && (
              <div
                role="alert"
                className="mb-3 flex items-start gap-2.5 rounded-[2px] border border-oxblood/45 bg-oxblood/10 p-3.5 text-xs font-medium text-oxblood"
              >
                <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="m-0">{cancelError}</p>
              </div>
            )}

            {tracked.canCancel ? (
              confirmingCancel ? (
                <div className="rounded-[2px] border border-oxblood/45 bg-oxblood/8 p-4">
                  <p className="m-0 text-sm font-semibold text-olive-nocturne">
                    {tracked.kind === 'ORDER'
                      ? `Cancel order ${tracked.code}?`
                      : `Cancel reservation ${tracked.code}?`}
                  </p>
                  <p className="mt-1 m-0 text-xs text-charcoal-olive">
                    {tracked.kind === 'ORDER'
                      ? 'This will notify the counter immediately and stop order preparation.'
                      : `This releases your ${String(tracked.partySize)} ${tracked.partySize === 1 ? 'seat' : 'seats'} immediately.`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <Button
                      variant="primary"
                      isLoading={isCancelling}
                      onClick={() => {
                        void handleConfirmCancellation();
                      }}
                    >
                      {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={isCancelling}
                      onClick={() => {
                        setConfirmingCancel(false);
                        setCancelError(null);
                      }}
                    >
                      {tracked.kind === 'ORDER'
                        ? 'Keep Order'
                        : 'Keep Reservation'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="m-0 text-xs text-charcoal-olive">
                    {tracked.kind === 'ORDER'
                      ? 'You can cancel online before kitchen preparation begins.'
                      : `Online cancellation is open up to ${String(tracked.cancellationCutoffMinutes)} minutes before seating.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingCancel(true);
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-oxblood px-4 py-2 text-xs font-semibold tracking-[0.04em] text-oxblood transition-colors hover:bg-oxblood hover:text-parchment"
                  >
                    {tracked.kind === 'ORDER'
                      ? 'Cancel Order'
                      : 'Cancel Reservation'}
                  </button>
                </div>
              )
            ) : (
              <p className="m-0 text-xs leading-relaxed text-charcoal-olive">
                {tracked.cancellationBlockedReason ??
                  'Online cancellation is unavailable for this status.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function TrackOrderDrawer() {
  const { isDrawerOpen, closeDrawer } = useTrack();
  const { settings } = usePublicSettings();
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isDrawerOpen) {
      return undefined;
    }

    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }
      trapFocusKeyDown(event, drawerRef.current);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={closeDrawer}
        className="fixed inset-0 bg-olive-nocturne/60"
      />

      <div
        ref={drawerRef}
        id="track-order-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="track-drawer-title"
        className="relative flex h-full w-full max-w-lg flex-col border-l border-olive-nocturne/25 bg-parchment text-charcoal-olive shadow-2xl sm:rounded-l-[6px]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-olive-nocturne/15 px-5 py-4 sm:px-6">
          <div>
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
              {settings.cafeName} · Self-Service
            </p>
            <h2
              id="track-drawer-title"
              className="mt-0.5 font-display text-2xl font-medium text-olive-nocturne"
            >
              Track &amp; Cancel Booking
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeDrawer}
            aria-label="Close tracking drawer"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/25 text-olive-nocturne transition-colors hover:bg-limestone/60"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <TrackBookingPanel compact />
        </div>
      </div>
    </div>
  );
}
