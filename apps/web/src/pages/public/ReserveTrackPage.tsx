import {
  formatTime12h,
  RESERVATION_STATUS_LABELS,
  type PublicReservationTrackingDto,
} from '@cafe/shared';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { useTrack } from '../../app/track-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { Button, LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  UsersIcon,
} from '../../components/ui/Icons';
import { formatCalendarDateLabel } from '../../features/reservations/date-utils';
import {
  ApiRequestError,
  cancelTrackedReservation,
  fetchTrackedReservation,
} from '../../lib/api';

export function ReserveTrackPage() {
  const { token = '' } = useParams<{ token: string }>();
  const location = useLocation();
  const { settings } = usePublicSettings();
  const { syncReservationFromPublicDto } = useTrack();

  const justCreated = Boolean(
    (location.state as { justCreated?: boolean } | null)?.justCreated,
  );

  const [reservation, setReservation] =
    useState<PublicReservationTrackingDto | null>(null);
  const [loadState, setLoadState] = useState<
    'loading' | 'ready' | 'not_found' | 'error'
  >('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccessNotice, setCancelSuccessNotice] = useState<string | null>(
    null,
  );

  const handleRetry = useCallback(() => {
    setLoadState('loading');
    setErrorMessage(null);
    setRefreshIndex((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!token) {
      return;
    }

    const controller = new AbortController();

    fetchTrackedReservation(token, controller.signal).then(
      (data) => {
        setReservation(data);
        syncReservationFromPublicDto(data);
        setLoadState('ready');
        setErrorMessage(null);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiRequestError && err.status === 404) {
          setLoadState('not_found');
          setErrorMessage(
            'We could not find a reservation matching this link.',
          );
          return;
        }
        setLoadState('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load reservation details right now.',
        );
      },
    );

    return () => {
      controller.abort();
    };
  }, [token, refreshIndex, syncReservationFromPublicDto]);

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => {
        setCopiedLink(false);
      }, 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleConfirmCancel = async () => {
    if (!token || isCancelling) {
      return;
    }

    setIsCancelling(true);
    setCancelError(null);
    try {
      const updated = await cancelTrackedReservation(token);
      setReservation(updated);
      syncReservationFromPublicDto(updated);
      setConfirmingCancel(false);
      setCancelSuccessNotice(
        'Your reservation has been cancelled and your seats have been released.',
      );
    } catch (err: unknown) {
      if (err instanceof ApiRequestError) {
        setCancelError(err.message);
      } else if (err instanceof Error) {
        setCancelError(err.message);
      } else {
        setCancelError('Unable to cancel reservation right now.');
      }
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <>
      <PageIntro
        eyebrow={`${settings.cafeName} · Reservation`}
        title={
          reservation
            ? reservation.status === 'CANCELLED'
              ? `Reservation ${reservation.confirmationCode}`
              : `Table Confirmed · ${reservation.confirmationCode}`
            : 'Your Table Reservation'
        }
        lead={
          reservation
            ? `${formatCalendarDateLabel(reservation.reservationDate)} at ${formatTime12h(reservation.slotTime)} · ${String(reservation.partySize)} ${reservation.partySize === 1 ? 'Guest' : 'Guests'}`
            : 'View your booking confirmation code, seating details, or manage cancellation.'
        }
        breadcrumbLabel="Reservation Details"
      />

      <section className="bg-parchment py-12 md:py-16">
        <div className="editorial-container">
          {!token || loadState === 'not_found' ? (
            <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-8 text-center">
              <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                Reservation not found
              </h2>
              <p className="mt-2 text-sm text-charcoal-olive">
                This tracking link is invalid or does not match an existing
                reservation.
              </p>
              <div className="mt-6">
                <LinkButton to="/reserve" variant="primary">
                  <span>Book a Table</span>
                  <ArrowRightIcon />
                </LinkButton>
              </div>
            </div>
          ) : loadState === 'loading' && !reservation ? (
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-charcoal-olive"
            >
              Loading your reservation details...
            </p>
          ) : loadState === 'error' && !reservation ? (
            <div
              role="alert"
              className="rounded-[2px] border border-oxblood/40 bg-oxblood/10 p-6 text-oxblood"
            >
              <h2 className="m-0 font-display text-2xl font-medium">
                Unable to load reservation
              </h2>
              <p className="mt-2 text-sm">{errorMessage}</p>
              <div className="mt-4">
                <Button variant="primary" onClick={handleRetry}>
                  Retry
                </Button>
              </div>
            </div>
          ) : reservation ? (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="space-y-8 lg:col-span-7">
                {justCreated && reservation.status === 'CONFIRMED' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-start gap-3 rounded-[2px] border border-olive-nocturne/30 bg-limestone/60 p-4 text-sm text-olive-nocturne"
                  >
                    <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-oxblood" />
                    <div>
                      <p className="m-0 font-semibold">
                        Your table is booked.
                      </p>
                      <p className="mt-1 m-0 text-charcoal-olive">
                        Save your confirmation code{' '}
                        <strong className="tabular-nums">
                          {reservation.confirmationCode}
                        </strong>{' '}
                        or bookmark this page for arrival and cancellation
                        access.
                      </p>
                    </div>
                  </div>
                )}

                {cancelSuccessNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-start gap-3 rounded-[2px] border border-olive-nocturne/30 bg-limestone/60 p-4 text-sm text-olive-nocturne"
                  >
                    <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-oxblood" />
                    <p className="m-0 font-medium">{cancelSuccessNotice}</p>
                  </div>
                )}

                <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-olive-nocturne/15 pb-5">
                    <div>
                      <Eyebrow tone="oxblood">Confirmation Code</Eyebrow>
                      <p className="mt-1.5 m-0 font-display text-4xl font-semibold tracking-wide tabular-nums text-olive-nocturne">
                        {reservation.confirmationCode}
                      </p>
                    </div>

                    <span
                      className={`rounded-[2px] border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] ${
                        reservation.status === 'CANCELLED'
                          ? 'border-oxblood/45 bg-oxblood/10 text-oxblood'
                          : 'border-olive-nocturne/30 bg-olive-nocturne text-parchment'
                      }`}
                    >
                      {RESERVATION_STATUS_LABELS[reservation.status]}
                    </span>
                  </div>

                  <dl className="mt-5 m-0 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                          Date
                        </dt>
                        <dd className="mt-1 m-0 font-semibold tabular-nums text-olive-nocturne">
                          {formatCalendarDateLabel(reservation.reservationDate)}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                          Time &amp; Duration
                        </dt>
                        <dd className="mt-1 m-0 font-semibold tabular-nums text-olive-nocturne">
                          {formatTime12h(reservation.slotTime)} (
                          {String(reservation.durationMinutes)} min)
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
                          {String(reservation.partySize)}{' '}
                          {reservation.partySize === 1 ? 'Guest' : 'Guests'}
                        </dd>
                      </div>
                    </div>

                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-olive/80">
                        Reserved For
                      </dt>
                      <dd className="mt-1 m-0 font-semibold text-olive-nocturne">
                        {reservation.customerName}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-olive-nocturne/15 pt-4 text-xs text-charcoal-olive">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        void handleCopyLink();
                      }}
                    >
                      {copiedLink
                        ? 'Confirmation Link Copied'
                        : 'Copy Confirmation Link'}
                    </Button>
                    <span>
                      Times shown in {reservation.timezone}.
                    </span>
                  </div>
                </div>

                <div className="rounded-[2px] border border-olive-nocturne/20 bg-parchment p-6">
                  <Eyebrow tone="oxblood">Manage Reservation</Eyebrow>
                  <h2 className="mt-1.5 font-display text-2xl font-medium text-olive-nocturne">
                    Cancellation &amp; Arrival Policy
                  </h2>

                  {cancelError && (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-[2px] border border-oxblood/45 bg-oxblood/10 p-4 text-sm text-oxblood"
                    >
                      <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="m-0 font-medium">{cancelError}</p>
                    </div>
                  )}

                  {reservation.canCancel ? (
                    <div className="mt-4 space-y-4">
                      <p className="m-0 text-sm text-charcoal-olive">
                        Need to change plans? You can cancel online up to{' '}
                        <span className="tabular-nums">
                          {String(reservation.cancellationCutoffMinutes)}
                        </span>{' '}
                        minutes before your seating time to release the seats
                        for other guests.
                      </p>

                      {confirmingCancel ? (
                        <div className="rounded-[2px] border border-oxblood/35 bg-oxblood/5 p-4">
                          <p className="m-0 text-sm font-semibold tabular-nums text-olive-nocturne">
                            Cancel reservation {reservation.confirmationCode}?
                          </p>
                          <p className="mt-1 m-0 text-xs tabular-nums text-charcoal-olive">
                            This action releases your{' '}
                            {String(reservation.partySize)}{' '}
                            {reservation.partySize === 1 ? 'seat' : 'seats'} at{' '}
                            {formatTime12h(reservation.slotTime)} immediately.
                          </p>
                          <div className="mt-4 flex flex-wrap gap-3">
                            <Button
                              variant="primary"
                              isLoading={isCancelling}
                              onClick={() => {
                                void handleConfirmCancel();
                              }}
                            >
                              {isCancelling
                                ? 'Cancelling...'
                                : 'Confirm Cancellation'}
                            </Button>
                            <Button
                              variant="secondary"
                              disabled={isCancelling}
                              onClick={() => {
                                setConfirmingCancel(false);
                                setCancelError(null);
                              }}
                            >
                              Keep Reservation
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setConfirmingCancel(true);
                          }}
                        >
                          Cancel Reservation
                        </Button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 m-0 text-sm text-charcoal-olive">
                      {reservation.cancellationBlockedReason ??
                        'Online cancellation is unavailable for this reservation.'}
                    </p>
                  )}
                </div>
              </div>

              <aside className="space-y-6 lg:col-span-5">
                <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-6">
                  <Eyebrow tone="oxblood">Visit Details</Eyebrow>
                  <h2 className="mt-1.5 font-display text-2xl font-medium text-olive-nocturne">
                    {settings.cafeName}
                  </h2>
                  <p className="mt-2 m-0 text-sm leading-relaxed text-charcoal-olive break-words">
                    {settings.address}
                  </p>
                  <p className="mt-3 m-0 text-xs text-charcoal-olive/80">
                    Questions or running late? Call us at{' '}
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                      className="font-semibold tabular-nums text-olive-nocturne underline underline-offset-4"
                    >
                      {settings.phone}
                    </a>
                    .
                  </p>

                  <div className="mt-6 flex flex-col gap-3">
                    <LinkButton to="/reserve" variant="secondary">
                      <span>Book Another Table</span>
                    </LinkButton>
                    <LinkButton to="/menu" variant="editorial">
                      <span>Preview the Menu</span>
                      <ArrowRightIcon />
                    </LinkButton>
                  </div>
                </div>
              </aside>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
