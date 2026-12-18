import {
  CreateReservationRequestSchema,
  formatTime12h,
  getCafeNowStatus,
  type ReservationAvailabilityDto,
  type ReservationSlotDto,
} from '@cafe/shared';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { useTrack } from '../../app/track-store';
import { Button } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  AlertCircleIcon,
  CalendarIcon,
  ClockIcon,
  UsersIcon,
} from '../../components/ui/Icons';
import {
  ApiRequestError,
  createReservation,
  fetchReservationAvailability,
  parseReservationConflictDetails,
} from '../../lib/api';
import {
  addDaysToCalendarDate,
  formatCalendarDateLabel,
} from './date-utils';

function generateIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `res-${String(Date.now())}-${Math.random().toString(36).slice(2, 12)}`;
}

function getSlotStatusText(slot: ReservationSlotDto): string {
  if (slot.available) {
    return `${String(slot.remainingCovers)} ${slot.remainingCovers === 1 ? 'seat' : 'seats'} left`;
  }
  if (slot.unavailableReason === 'NOTICE_CUTOFF') {
    return 'Notice cutoff';
  }
  if (slot.unavailableReason === 'FULL') {
    return 'Full';
  }
  return `${String(slot.remainingCovers)} left`;
}

export function ReservationBookingForm() {
  const navigate = useNavigate();
  const { settings } = usePublicSettings();
  const { recordReservationBooking } = useTrack();

  const nowStatus = getCafeNowStatus(settings);
  const minDate = nowStatus.dateString;
  const maxDate = addDaysToCalendarDate(minDate, settings.bookingAdvanceDays);

  const [partySize, setPartySize] = useState<number>(() =>
    Math.min(2, settings.maxPartySize),
  );
  const [selectedDate, setSelectedDate] = useState<string>(minDate);
  const [selectedSlotTime, setSelectedSlotTime] = useState<string>('');

  const [availabilityState, setAvailabilityState] = useState<{
    resolvedKey: string;
    data: ReservationAvailabilityDto | null;
    error: string | null;
  }>({
    resolvedKey: '',
    data: null,
    error: null,
  });
  const [slotsRefreshIndex, setSlotsRefreshIndex] = useState<number>(0);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const slotSectionRef = useRef<HTMLFieldSetElement>(null);

  const clampedPartySize = Math.max(
    1,
    Math.min(partySize, settings.maxPartySize),
  );
  const requestKey = `${selectedDate}:${String(clampedPartySize)}:${String(slotsRefreshIndex)}`;
  const slotsLoading = availabilityState.resolvedKey !== requestKey;
  const availability = availabilityState.data;
  const slotsError = slotsLoading ? null : availabilityState.error;

  const quickDates = useMemo(
    () =>
      [0, 1, 2]
        .filter((offset) => offset <= settings.bookingAdvanceDays)
        .map((offset) => {
          const date = addDaysToCalendarDate(minDate, offset);
          const label =
            offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatCalendarDateLabel(date);
          return { date, label };
        }),
    [minDate, settings.bookingAdvanceDays],
  );

  const attemptFingerprint = useMemo(
    () =>
      JSON.stringify({
        selectedDate,
        selectedSlotTime,
        partySize: clampedPartySize,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        specialRequests: specialRequests.trim(),
      }),
    [
      selectedDate,
      selectedSlotTime,
      clampedPartySize,
      customerName,
      customerPhone,
      specialRequests,
    ],
  );

  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchReservationAvailability(
      { date: selectedDate, partySize: clampedPartySize },
      controller.signal,
    ).then(
      (data) => {
        setAvailabilityState({
          resolvedKey: requestKey,
          data,
          error: null,
        });
        setSelectedSlotTime((prev) => {
          if (!prev) {
            return '';
          }
          const matching = data.slots.find((slot) => slot.slotTime === prev);
          return matching?.available ? prev : '';
        });
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setAvailabilityState({
          resolvedKey: requestKey,
          data: null,
          error:
            err instanceof Error
              ? err.message
              : 'Unable to check table availability right now.',
        });
      },
    );

    return () => {
      controller.abort();
    };
  }, [selectedDate, clampedPartySize, requestKey]);

  const handleRetrySlots = useCallback(() => {
    setSlotsRefreshIndex((n) => n + 1);
  }, []);

  const partySizeOptions = useMemo(
    () => Array.from({ length: settings.maxPartySize }, (_, idx) => idx + 1),
    [settings.maxPartySize],
  );

  const availableSlotCount = useMemo(
    () => availability?.slots.filter((slot) => slot.available).length ?? 0,
    [availability],
  );

  const selectedSlot = useMemo(
    () =>
      availability?.slots.find((slot) => slot.slotTime === selectedSlotTime) ??
      null,
    [availability, selectedSlotTime],
  );

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setSubmitError(null);
    setConflictNotice(null);
    setFieldErrors({});

    if (!selectedSlotTime || !selectedSlot?.available) {
      setFieldErrors((prev) => ({
        ...prev,
        slotTime: 'Please select an available time slot.',
      }));
      setSubmitError('Please choose an available time slot before confirming.');
      return;
    }

    if (
      idempotencyRef.current === null ||
      idempotencyRef.current.fingerprint !== attemptFingerprint
    ) {
      idempotencyRef.current = {
        fingerprint: attemptFingerprint,
        key: generateIdempotencyKey(),
      };
    }

    const candidatePayload = {
      idempotencyKey: idempotencyRef.current.key,
      reservationDate: selectedDate,
      slotTime: selectedSlotTime,
      partySize: clampedPartySize,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      specialRequests: specialRequests.trim() || null,
    };

    const parsed = CreateReservationRequestSchema.safeParse(candidatePayload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setSubmitError('Please review the highlighted fields below.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createReservation(parsed.data);
      recordReservationBooking(created, parsed.data.customerPhone);
      void navigate(`/reservations/track/${created.trackingToken}`, {
        replace: true,
        state: { justCreated: true },
      });
    } catch (err: unknown) {
      if (err instanceof ApiRequestError && err.status === 409) {
        const conflict = parseReservationConflictDetails(err.details);
        if (conflict) {
          setAvailabilityState({
            resolvedKey: requestKey,
            data: conflict.availability,
            error: null,
          });
          const refreshedMatch = conflict.availability.slots.find(
            (slot) => slot.slotTime === selectedSlotTime,
          );
          if (!refreshedMatch?.available) {
            setSelectedSlotTime('');
          }
          idempotencyRef.current = null;
          setConflictNotice(err.message);
          if (typeof slotSectionRef.current?.scrollIntoView === 'function') {
            slotSectionRef.current.scrollIntoView({ block: 'nearest' });
          }
        } else {
          setSubmitError(err.message);
        }
      } else if (err instanceof ApiRequestError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          'Unable to complete your reservation right now. Please try again.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          noValidate
          className="space-y-8"
        >
          <fieldset className="m-0 border-0 border-b border-olive-nocturne/15 p-0 pb-7">
            <Eyebrow tone="oxblood">01 · Party &amp; Date</Eyebrow>
            <legend className="mt-2 font-display text-2xl font-medium text-olive-nocturne">
              Select guests &amp; preferred day
            </legend>

            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reservation-party-size"
                  className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                >
                  <UsersIcon className="h-4 w-4 text-oxblood" />
                  <span>Party Size</span>
                </label>
                <select
                  id="reservation-party-size"
                  name="partySize"
                  value={clampedPartySize}
                  onChange={(event) => {
                    setPartySize(Number(event.target.value));
                    setConflictNotice(null);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                >
                  {partySizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {String(size)} {size === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 m-0 text-xs text-charcoal-olive/75">
                  Online bookings support up to {String(settings.maxPartySize)}{' '}
                  guests. For larger tables, call {settings.phone}.
                </p>
              </div>

              <div>
                <label
                  htmlFor="reservation-date"
                  className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                >
                  <CalendarIcon className="h-4 w-4 text-oxblood" />
                  <span>Reservation Date</span>
                </label>
                <input
                  id="reservation-date"
                  name="reservationDate"
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={selectedDate}
                  onChange={(event) => {
                    if (event.target.value) {
                      setSelectedDate(event.target.value);
                      setConflictNotice(null);
                    }
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                />
                <p className="mt-1.5 m-0 text-xs text-charcoal-olive/75">
                  {formatCalendarDateLabel(selectedDate)} ({settings.timezone})
                </p>
              </div>
            </div>

            {quickDates.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-charcoal-olive/80">
                  Quick dates:
                </span>
                {quickDates.map((entry) => {
                  const isActive = entry.date === selectedDate;
                  return (
                    <button
                      key={entry.date}
                      type="button"
                      onClick={() => {
                        setSelectedDate(entry.date);
                        setConflictNotice(null);
                      }}
                      aria-pressed={isActive}
                      className={`min-h-[44px] cursor-pointer rounded-[2px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border-oxblood bg-oxblood text-parchment'
                          : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne hover:bg-limestone/45'
                      }`}
                    >
                      {entry.label}
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>

          <fieldset
            ref={slotSectionRef}
            className="m-0 border-0 border-b border-olive-nocturne/15 p-0 pb-7"
          >
            <Eyebrow tone="oxblood">02 · Available Time Slots</Eyebrow>
            <legend className="mt-2 font-display text-2xl font-medium text-olive-nocturne">
              Choose a seating time
            </legend>
            <p className="mt-1.5 m-0 text-xs text-charcoal-olive/80">
              Each reservation holds your table for{' '}
              {String(
                availability?.slotDurationMinutes ??
                  settings.slotDurationMinutes,
              )}{' '}
              minutes. Requires at least{' '}
              {String(
                availability?.minBookingNoticeMinutes ??
                  settings.minBookingNoticeMinutes,
              )}{' '}
              minutes advance notice.
            </p>

            {conflictNotice && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-[2px] border border-oxblood/45 bg-oxblood/10 p-4 text-sm text-oxblood"
              >
                <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="m-0 font-semibold">Slot availability updated</p>
                  <p className="mt-1 m-0">{conflictNotice}</p>
                </div>
              </div>
            )}

            {slotsLoading ? (
              <p
                role="status"
                aria-live="polite"
                className="mt-4 text-sm text-charcoal-olive"
              >
                Checking live table availability...
              </p>
            ) : slotsError ? (
              <div
                role="alert"
                className="mt-4 rounded-[2px] border border-oxblood/40 bg-oxblood/10 p-4 text-sm text-oxblood"
              >
                <p className="m-0 font-medium">{slotsError}</p>
                <div className="mt-3">
                  <Button variant="secondary" onClick={handleRetrySlots}>
                    Retry Availability Check
                  </Button>
                </div>
              </div>
            ) : availability && !availability.isBookableDate ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 rounded-[2px] border border-olive-nocturne/25 bg-limestone/45 p-5 text-sm text-olive-nocturne"
              >
                <p className="m-0 font-semibold">
                  {availability.unavailableMessage ??
                    'No reservations available on this date.'}
                </p>
                <p className="mt-1 m-0 text-xs text-charcoal-olive/85">
                  Please choose another day within the next{' '}
                  {String(availability.bookingAdvanceDays)} days.
                </p>
              </div>
            ) : availability && availability.slots.length === 0 ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 rounded-[2px] border border-olive-nocturne/25 bg-limestone/45 p-5 text-sm text-olive-nocturne"
              >
                No seating slots fit within opening hours on this date.
              </div>
            ) : availability ? (
              <div className="mt-4">
                {availableSlotCount === 0 && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-4 rounded-[2px] border border-olive-nocturne/25 bg-limestone/45 p-4 text-sm text-olive-nocturne"
                  >
                    No open slots remain for {String(clampedPartySize)}{' '}
                    {clampedPartySize === 1 ? 'guest' : 'guests'} on{' '}
                    {formatCalendarDateLabel(selectedDate)}. Try another date or
                    a smaller party size.
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Available seating time slots"
                  className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4"
                >
                  {availability.slots.map((slot) => {
                    const isSelected = selectedSlotTime === slot.slotTime;
                    return (
                      <button
                        key={slot.slotTime}
                        type="button"
                        disabled={!slot.available}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedSlotTime(slot.slotTime);
                          setFieldErrors((prev) => ({
                            ...prev,
                            slotTime: '',
                          }));
                          setConflictNotice(null);
                        }}
                        className={`flex min-h-[56px] flex-col items-start justify-center rounded-[2px] border px-3 py-2 text-left transition-colors ${
                          !slot.available
                            ? 'cursor-not-allowed border-olive-nocturne/15 bg-limestone/35 text-charcoal-olive/55 opacity-65'
                            : isSelected
                              ? 'cursor-pointer border-oxblood bg-oxblood text-parchment'
                              : 'cursor-pointer border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne hover:bg-limestone/45'
                        }`}
                      >
                        <span className="text-sm font-semibold">
                          {slot.label}
                        </span>
                        <span
                          className={`mt-0.5 text-[11px] ${
                            isSelected
                              ? 'text-parchment/85'
                              : 'text-charcoal-olive/75'
                          }`}
                        >
                          {getSlotStatusText(slot)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {fieldErrors.slotTime && (
              <p
                role="alert"
                className="mt-2 m-0 text-xs font-semibold text-oxblood"
              >
                {fieldErrors.slotTime}
              </p>
            )}
          </fieldset>

          <fieldset className="m-0 border-0 p-0">
            <Eyebrow tone="oxblood">03 · Guest Details</Eyebrow>
            <legend className="mt-2 font-display text-2xl font-medium text-olive-nocturne">
              Who are we welcoming?
            </legend>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reservation-customer-name"
                  className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                >
                  Full Name <span className="text-oxblood">*</span>
                </label>
                <input
                  id="reservation-customer-name"
                  name="customerName"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={customerName}
                  onChange={(event) => {
                    setCustomerName(event.target.value);
                  }}
                  placeholder="Your name"
                  aria-invalid={Boolean(fieldErrors.customerName)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                />
                {fieldErrors.customerName && (
                  <p
                    role="alert"
                    className="mt-1.5 m-0 text-xs font-semibold text-oxblood"
                  >
                    {fieldErrors.customerName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reservation-customer-phone"
                  className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                >
                  Mobile Number <span className="text-oxblood">*</span>
                </label>
                <input
                  id="reservation-customer-phone"
                  name="customerPhone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  maxLength={24}
                  value={customerPhone}
                  onChange={(event) => {
                    setCustomerPhone(event.target.value);
                  }}
                  placeholder="10-digit mobile or +91..."
                  aria-invalid={Boolean(fieldErrors.customerPhone)}
                  className="mt-1.5 min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                />
                {fieldErrors.customerPhone ? (
                  <p
                    role="alert"
                    className="mt-1.5 m-0 text-xs font-semibold text-oxblood"
                  >
                    {fieldErrors.customerPhone}
                  </p>
                ) : (
                  <p className="mt-1.5 m-0 text-xs text-charcoal-olive/75">
                    Used only by staff if needed. Omitted from public
                    confirmation links.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="reservation-special-requests"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
              >
                Special Requests (Optional)
              </label>
              <textarea
                id="reservation-special-requests"
                name="specialRequests"
                rows={3}
                maxLength={300}
                value={specialRequests}
                onChange={(event) => {
                  setSpecialRequests(event.target.value);
                }}
                placeholder="Seating preferences, high chair, or dietary notes (staff only)"
                className="mt-1.5 w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
              />
              <p className="mt-1 m-0 text-xs text-charcoal-olive/75">
                Shared with cafe staff only and never displayed on public
                confirmation links.
              </p>
            </div>
          </fieldset>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[2px] border border-oxblood/45 bg-oxblood/10 p-4 text-sm text-oxblood"
            >
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="m-0 font-medium">{submitError}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitting || slotsLoading}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? 'Confirming Table...' : 'Confirm Reservation'}
            </Button>
          </div>
        </form>
      </div>

      <aside className="lg:col-span-5">
        <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-6">
          <Eyebrow tone="oxblood">Reservation Summary</Eyebrow>
          <h2 className="mt-1.5 font-display text-2xl font-medium text-olive-nocturne">
            {settings.cafeName}
          </h2>

          <dl className="mt-5 m-0 divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15 text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-charcoal-olive">Date</dt>
              <dd className="m-0 font-semibold text-olive-nocturne">
                {formatCalendarDateLabel(selectedDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-charcoal-olive">Time Slot</dt>
              <dd className="m-0 font-semibold text-olive-nocturne">
                {selectedSlotTime
                  ? formatTime12h(selectedSlotTime)
                  : 'Select a slot'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-charcoal-olive">Party Size</dt>
              <dd className="m-0 font-semibold text-olive-nocturne">
                {String(clampedPartySize)}{' '}
                {clampedPartySize === 1 ? 'Guest' : 'Guests'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-charcoal-olive">Seating Duration</dt>
              <dd className="m-0 font-medium text-olive-nocturne">
                {String(
                  availability?.slotDurationMinutes ??
                    settings.slotDurationMinutes,
                )}{' '}
                minutes
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-charcoal-olive">Timezone</dt>
              <dd className="m-0 text-charcoal-olive">{settings.timezone}</dd>
            </div>
          </dl>

          <div className="mt-5 flex items-start gap-2.5 text-xs leading-relaxed text-charcoal-olive/85">
            <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
            <p className="m-0">
              Instant confirmation with a unique reference code. You can view or
              cancel your reservation online up to{' '}
              {String(
                availability?.cancellationCutoffMinutes ??
                  settings.cancellationCutoffMinutes,
              )}{' '}
              minutes before your seating time.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
