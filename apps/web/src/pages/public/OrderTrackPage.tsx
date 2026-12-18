import {
  formatPaiseToInr,
  formatPriceDeltaInr,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type PublicOrderTrackingDto,
} from '@cafe/shared';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { useTrack } from '../../app/track-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { Button, LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  ClockIcon,
} from '../../components/ui/Icons';
import { ApiRequestError, fetchTrackedOrder } from '../../lib/api';

const ACTIVE_POLL_STATUSES = new Set<OrderStatus>([
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
]);

const ORDER_PROGRESS_STEPS: readonly OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'COMPLETED',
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

export function OrderTrackPage() {
  const { token = '' } = useParams<{ token: string }>();
  const { settings } = usePublicSettings();
  const { syncOrderFromPublicDto } = useTrack();

  const [order, setOrder] = useState<PublicOrderTrackingDto | null>(null);
  const [loadState, setLoadState] = useState<
    'loading' | 'ready' | 'not_found' | 'error'
  >('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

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

    fetchTrackedOrder(token, controller.signal).then(
      (data) => {
        setOrder(data);
        syncOrderFromPublicDto(data);
        setLoadState('ready');
        setErrorMessage(null);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiRequestError && err.status === 404) {
          setLoadState('not_found');
          setErrorMessage('We could not find an order matching this link.');
          return;
        }
        setLoadState('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load order status right now.',
        );
      },
    );

    return () => {
      controller.abort();
    };
  }, [token, refreshIndex, syncOrderFromPublicDto]);

  useEffect(() => {
    if (!order || !ACTIVE_POLL_STATUSES.has(order.status)) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setRefreshIndex((n) => n + 1);
    }, 12_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [order]);

  const handleCopyTrackingUrl = async () => {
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

  const activeStepIndex = order
    ? ORDER_PROGRESS_STEPS.indexOf(order.status)
    : -1;

  return (
    <>
      <PageIntro
        eyebrow={`${settings.cafeName} · Order Status`}
        title={order ? `Order ${order.orderNumber}` : 'Track Your Order'}
        lead={
          order
            ? order.fulfilmentType === 'DINE_IN'
              ? `Dine-In service${order.tableLabel ? ` · Table ${order.tableLabel}` : ''}`
              : 'Counter Pickup order · Pay at counter'
            : `Live kitchen and counter updates for your ${settings.cafeName} order.`
        }
        breadcrumbLabel="Order Tracking"
      />

      <section className="bg-parchment py-12 md:py-16">
        <div className="editorial-container">
          {!token || loadState === 'not_found' ? (
            <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-8 text-center">
              <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                Order not found
              </h2>
              <p className="mt-2 text-sm text-charcoal-olive">
                This tracking link is invalid or does not match an active order.
              </p>
              <div className="mt-6">
                <LinkButton to="/menu" variant="primary">
                  <span>Browse Menu</span>
                  <ArrowRightIcon />
                </LinkButton>
              </div>
            </div>
          ) : loadState === 'loading' && !order ? (
            <p role="status" aria-live="polite" className="text-sm text-charcoal-olive">
              Loading your order details...
            </p>
          ) : loadState === 'error' && !order ? (
            <div
              role="alert"
              className="rounded-[2px] border border-oxblood/40 bg-oxblood/10 p-6 text-oxblood"
            >
              <h2 className="m-0 font-display text-2xl font-medium">
                Unable to load order tracking
              </h2>
              <p className="mt-2 text-sm">{errorMessage}</p>
              <div className="mt-4">
                <Button variant="primary" onClick={handleRetry}>
                  Retry
                </Button>
              </div>
            </div>
          ) : order ? (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="space-y-8 lg:col-span-7">
                <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <Eyebrow tone="oxblood">Current Status</Eyebrow>
                      <h2 className="mt-1.5 font-display text-3xl font-medium text-olive-nocturne">
                        {ORDER_STATUS_LABELS[order.status]}
                      </h2>
                    </div>

                    <span className="rounded-[2px] border border-olive-nocturne/25 bg-parchment px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne">
                      {order.fulfilmentType === 'DINE_IN'
                        ? `Dine-In${order.tableLabel ? ` · ${order.tableLabel}` : ''}`
                        : 'Counter Pickup'}
                    </span>
                  </div>

                  {order.status === 'CANCELLED' ? (
                    <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-[2px] border border-oxblood/40 bg-oxblood/10 p-4 text-sm text-oxblood"
                    >
                      <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="m-0 font-medium">
                        This order was cancelled. Please speak with cafe staff at
                        the counter if you need assistance.
                      </p>
                    </div>
                  ) : (
                    <ol
                      aria-label="Order progress"
                      className="mt-6 m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-5"
                    >
                      {ORDER_PROGRESS_STEPS.map((step, index) => {
                        const isCompleted = index <= activeStepIndex;
                        const isCurrent = step === order.status;
                        return (
                          <li
                            key={step}
                            aria-current={isCurrent ? 'step' : undefined}
                            className={`rounded-[2px] border px-3 py-2.5 text-xs ${
                              isCurrent
                                ? 'border-oxblood bg-oxblood text-parchment font-semibold'
                                : isCompleted
                                  ? 'border-olive-nocturne/40 bg-olive-nocturne text-parchment'
                                  : 'border-olive-nocturne/15 bg-parchment text-charcoal-olive/70'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[step]}
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  {order.estimatedReadyAt && order.status !== 'CANCELLED' && (
                    <p className="mt-5 m-0 flex items-center gap-2 text-sm text-olive-nocturne">
                      <ClockIcon className="h-4 w-4 text-oxblood" />
                      <span>
                        Estimated ready time:{' '}
                        <strong className="tabular-nums">
                          {formatDateTimeInCafeTz(
                            order.estimatedReadyAt,
                            settings.timezone,
                          )}
                        </strong>
                      </span>
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-olive-nocturne/15 pt-4 text-xs text-charcoal-olive">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        void handleCopyTrackingUrl();
                      }}
                    >
                      {copiedLink ? 'Tracking Link Copied' : 'Copy Tracking Link'}
                    </Button>
                    <span>
                      {ACTIVE_POLL_STATUSES.has(order.status)
                        ? 'Updates automatically every 12 seconds.'
                        : 'Final order status reached.'}
                    </span>
                  </div>
                </div>

                <div className="rounded-[2px] border border-olive-nocturne/20 bg-parchment p-6">
                  <Eyebrow tone="oxblood">Ordered Items</Eyebrow>
                  <ul className="mt-4 m-0 list-none divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15 p-0">
                    {order.items.map((item) => (
                      <li key={item.id} className="py-3.5 text-sm">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="m-0 font-semibold tabular-nums text-olive-nocturne">
                              {String(item.quantity)} × {item.itemNameSnapshot}
                            </p>
                            {item.selectedOptionsSnapshot.length > 0 && (
                              <ul className="mt-1 m-0 list-none space-y-0.5 pl-0 text-xs tabular-nums text-charcoal-olive/80">
                                {item.selectedOptionsSnapshot.map((opt, idx) => (
                                  <li key={`${item.id}-opt-${String(idx)}`}>
                                    {opt.groupName}: {opt.optionName} (
                                    {formatPriceDeltaInr(opt.priceDeltaPaise)})
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-olive-nocturne">
                            {formatPaiseToInr(item.lineTotalPaise)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <aside className="space-y-6 lg:col-span-5">
                <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-6">
                  <Eyebrow tone="oxblood">Summary &amp; Settlement</Eyebrow>
                  <dl className="mt-4 m-0 space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">Guest</dt>
                      <dd className="m-0 font-semibold text-olive-nocturne">
                        {order.customerName}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">Order Number</dt>
                      <dd className="m-0 font-semibold tabular-nums text-olive-nocturne">
                        {order.orderNumber}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">Payment Method</dt>
                      <dd className="m-0 font-medium text-olive-nocturne">
                        Pay at Counter
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">Payment Status</dt>
                      <dd className="m-0 font-semibold text-oxblood">
                        {order.paymentStatus === 'UNPAID'
                          ? 'Unpaid — Settle at counter'
                          : order.paymentStatus}
                      </dd>
                    </div>
                  </dl>

                  <dl className="mt-5 m-0 space-y-2 border-t border-olive-nocturne/15 pt-4 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">Subtotal</dt>
                      <dd className="m-0 font-medium tabular-nums text-olive-nocturne">
                        {formatPaiseToInr(order.subtotalPaise)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">Tax</dt>
                      <dd className="m-0 font-medium tabular-nums text-olive-nocturne">
                        {formatPaiseToInr(order.taxPaise)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-olive-nocturne/15 pt-2 text-base font-semibold text-olive-nocturne">
                      <dt>Total Due at Counter</dt>
                      <dd className="m-0 tabular-nums">
                        {formatPaiseToInr(order.totalPaise)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-6">
                    <LinkButton to="/menu" variant="secondary" className="w-full">
                      <span>Return to Menu</span>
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
