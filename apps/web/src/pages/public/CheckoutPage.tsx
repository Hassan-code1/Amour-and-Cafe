import {
  CreateOrderRequestSchema,
  formatPaiseToInr,
  formatPriceDeltaInr,
  formatTime12h,
  getCafeNowStatus,
  type FulfilmentType,
} from '@cafe/shared';
import { useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCart } from '../../app/cart-store';
import { usePublicSettings } from '../../app/public-settings-store';
import { useTrack } from '../../app/track-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { Button, LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  AlertCircleIcon,
  ArrowRightIcon,
} from '../../components/ui/Icons';
import { ApiRequestError, createGuestOrder } from '../../lib/api';

function generateIdempotencyKey(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `idem-${String(Date.now())}-${Math.random().toString(36).slice(2, 12)}`;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTable = searchParams.get('table')?.trim() ?? '';

  const { settings } = usePublicSettings();
  const { summary, openCart, clearCart } = useCart();
  const { recordOrderBooking } = useTrack();

  const defaultFulfilment: FulfilmentType =
    initialTable && settings.dineInEnabled
      ? 'DINE_IN'
      : settings.pickupEnabled
        ? 'PICKUP'
        : 'DINE_IN';

  const [fulfilmentType, setFulfilmentType] =
    useState<FulfilmentType>(defaultFulfilment);
  const [tableLabel, setTableLabel] = useState(initialTable);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Tie idempotency key to current cart line contents so double-clicks / retries
  // reuse the same key, while cart modifications allocate a fresh key.
  const cartFingerprint = useMemo(
    () =>
      summary.items
        .map(
          (entry) =>
            `${entry.item.menuItemId}:${entry.item.selectedOptions
              .map((opt) => opt.optionId)
              .join(',')}:${String(entry.item.quantity)}`,
        )
        .join('|'),
    [summary.items],
  );

  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );

  const nowStatus = getCafeNowStatus(settings);
  const bothFulfilmentsDisabled =
    !settings.pickupEnabled && !settings.dineInEnabled;
  const taxPercentLabel = (settings.taxRateBps / 100)
    .toFixed(2)
    .replace(/\.00$/, '');

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setSubmitError(null);
    setFieldErrors({});

    if (summary.items.length === 0 || summary.hasUnavailableItems) {
      setSubmitError(
        'Please resolve unavailable items in your cart before placing your order.',
      );
      return;
    }

    if (
      idempotencyRef.current === null ||
      idempotencyRef.current.fingerprint !== cartFingerprint
    ) {
      idempotencyRef.current = {
        fingerprint: cartFingerprint,
        key: generateIdempotencyKey(),
      };
    }

    const candidatePayload = {
      idempotencyKey: idempotencyRef.current.key,
      fulfilmentType,
      tableLabel: fulfilmentType === 'DINE_IN' ? tableLabel.trim() : null,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      notes: notes.trim() || null,
      items: summary.items.map((entry) => ({
        menuItemId: entry.item.menuItemId,
        selectedOptionIds: entry.item.selectedOptions.map(
          (opt) => opt.optionId,
        ),
        quantity: entry.item.quantity,
      })),
    };

    const parsed = CreateOrderRequestSchema.safeParse(candidatePayload);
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
      const createdOrder = await createGuestOrder(parsed.data);
      recordOrderBooking(createdOrder, parsed.data.customerPhone);
      clearCart();
      void navigate(`/orders/track/${createdOrder.trackingToken}`, {
        replace: true,
      });
    } catch (err: unknown) {
      if (err instanceof ApiRequestError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError('Unable to submit order right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageIntro
        eyebrow="Guest Checkout"
        title="Confirm Your Order"
        lead={`Choose counter pickup or dine-in service at ${settings.cafeName}. Payment is settled at the counter—no online payment is required here.`}
        breadcrumbLabel="Checkout"
        aside={
          <aside className="border-l-2 border-olive-nocturne/30 py-1 pl-4 text-xs leading-relaxed text-charcoal-olive/90">
            <strong className="font-semibold text-olive-nocturne">
              Counter Settlement:
            </strong>{' '}
            Your order goes straight to the bar and kitchen. Settle at the
            counter when collecting pickup or finishing dine-in.
          </aside>
        }
      />

      <section className="bg-parchment py-12 md:py-16">
        <div className="editorial-container">
          {summary.items.length === 0 ? (
            <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-8 text-center">
              <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                Your cart is empty
              </h2>
              <p className="mt-2 text-sm text-charcoal-olive">
                Add drinks or bakery items from the menu before checking out.
              </p>
              <div className="mt-6">
                <LinkButton to="/menu" variant="primary">
                  <span>Browse Menu</span>
                  <ArrowRightIcon />
                </LinkButton>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                {summary.hasUnavailableItems && (
                  <div
                    role="alert"
                    className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-oxblood/45 bg-oxblood/10 p-4 text-sm text-oxblood"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="m-0 font-medium">
                        Some items in your cart are sold out or need option
                        updates before checkout.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={(event) => {
                        openCart(event.currentTarget);
                      }}
                    >
                      Review Cart
                    </Button>
                  </div>
                )}

                {(!nowStatus.isOpenNow || nowStatus.todayBlackout?.ordersBlocked) && (
                  <div
                    role="status"
                    className="mb-6 rounded-[2px] border border-olive-nocturne/30 bg-limestone/55 p-4 text-xs text-olive-nocturne"
                  >
                    <p className="m-0 font-semibold">
                      Service hours notice
                    </p>
                    <p className="mt-1 m-0 text-charcoal-olive">
                      {nowStatus.todayBlackout?.ordersBlocked
                        ? `Orders may be unavailable today (${nowStatus.todayBlackout.reason ?? 'Scheduled closure'}).`
                        : nowStatus.todayHours?.isOpen
                          ? `Scheduled ordering hours today (${settings.timezone}): ${formatTime12h(nowStatus.todayHours.openTime)} – ${formatTime12h(nowStatus.todayHours.closeTime)}.`
                          : 'The cafe is scheduled as closed today.'}{' '}
                      Order acceptance is verified authoritatively by the server.
                    </p>
                  </div>
                )}

                <form
                  onSubmit={(event) => {
                    void handleSubmit(event);
                  }}
                  noValidate
                  className="space-y-8"
                >
                  <fieldset className="m-0 border-0 border-b border-olive-nocturne/15 p-0 pb-7">
                    <Eyebrow tone="oxblood">01 · Fulfilment</Eyebrow>
                    <legend className="mt-2 font-display text-2xl font-medium text-olive-nocturne">
                      How would you like your order?
                    </legend>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label
                        className={`flex min-h-[72px] cursor-pointer flex-col justify-between rounded-[2px] border p-4 transition-colors ${
                          !settings.pickupEnabled
                            ? 'cursor-not-allowed border-olive-nocturne/15 bg-limestone/35 opacity-55'
                            : fulfilmentType === 'PICKUP'
                              ? 'border-oxblood bg-oxblood/5'
                              : 'border-olive-nocturne/25 bg-parchment hover:border-olive-nocturne'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-olive-nocturne">
                            Counter Pickup
                          </span>
                          <input
                            type="radio"
                            name="fulfilmentType"
                            value="PICKUP"
                            disabled={!settings.pickupEnabled}
                            checked={fulfilmentType === 'PICKUP'}
                            onChange={() => {
                              setFulfilmentType('PICKUP');
                              setFieldErrors((prev) => ({
                                ...prev,
                                tableLabel: '',
                              }));
                            }}
                            className="h-4 w-4 accent-oxblood"
                          />
                        </div>
                        <span className="mt-1 text-xs text-charcoal-olive/80">
                          {settings.pickupEnabled
                            ? `Collect at counter (~${String(settings.pickupLeadTimeMinutes)} mins lead time)`
                            : 'Currently unavailable'}
                        </span>
                      </label>

                      <label
                        className={`flex min-h-[72px] cursor-pointer flex-col justify-between rounded-[2px] border p-4 transition-colors ${
                          !settings.dineInEnabled
                            ? 'cursor-not-allowed border-olive-nocturne/15 bg-limestone/35 opacity-55'
                            : fulfilmentType === 'DINE_IN'
                              ? 'border-oxblood bg-oxblood/5'
                              : 'border-olive-nocturne/25 bg-parchment hover:border-olive-nocturne'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-olive-nocturne">
                            Dine-In / Table
                          </span>
                          <input
                            type="radio"
                            name="fulfilmentType"
                            value="DINE_IN"
                            disabled={!settings.dineInEnabled}
                            checked={fulfilmentType === 'DINE_IN'}
                            onChange={() => {
                              setFulfilmentType('DINE_IN');
                            }}
                            className="h-4 w-4 accent-oxblood"
                          />
                        </div>
                        <span className="mt-1 text-xs text-charcoal-olive/80">
                          {settings.dineInEnabled
                            ? 'Served to your table inside the cafe'
                            : 'Currently unavailable'}
                        </span>
                      </label>
                    </div>

                    {fulfilmentType === 'DINE_IN' && (
                      <div className="mt-4">
                        <label
                          htmlFor="checkout-table-label"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                        >
                          Table Label <span className="text-oxblood">*</span>
                        </label>
                        <input
                          id="checkout-table-label"
                          name="tableLabel"
                          type="text"
                          required
                          maxLength={24}
                          value={tableLabel}
                          onChange={(event) => {
                            setTableLabel(event.target.value);
                          }}
                          placeholder="e.g., T4 or Courtyard 2"
                          aria-invalid={Boolean(fieldErrors.tableLabel)}
                          className="mt-1.5 min-h-[44px] w-full max-w-xs rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                        />
                        {fieldErrors.tableLabel ? (
                          <p
                            role="alert"
                            className="mt-1.5 m-0 text-xs font-semibold text-oxblood"
                          >
                            {fieldErrors.tableLabel}
                          </p>
                        ) : (
                          <p className="mt-1.5 m-0 text-xs text-charcoal-olive/75">
                            Enter the table number or marker on your table.
                          </p>
                        )}
                      </div>
                    )}
                  </fieldset>

                  <fieldset className="m-0 border-0 border-b border-olive-nocturne/15 p-0 pb-7">
                    <Eyebrow tone="oxblood">02 · Guest Details</Eyebrow>
                    <legend className="mt-2 font-display text-2xl font-medium text-olive-nocturne">
                      Who is this order for?
                    </legend>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="checkout-customer-name"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                        >
                          Full Name <span className="text-oxblood">*</span>
                        </label>
                        <input
                          id="checkout-customer-name"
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
                          htmlFor="checkout-customer-phone"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                        >
                          Mobile Number <span className="text-oxblood">*</span>
                        </label>
                        <input
                          id="checkout-customer-phone"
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
                            Used only by staff for order questions. Omitted from
                            public tracking links.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      <label
                        htmlFor="checkout-notes"
                        className="block text-xs font-semibold uppercase tracking-[0.14em] text-olive-nocturne"
                      >
                        Kitchen / Preparation Notes (Optional)
                      </label>
                      <textarea
                        id="checkout-notes"
                        name="notes"
                        rows={3}
                        maxLength={300}
                        value={notes}
                        onChange={(event) => {
                          setNotes(event.target.value);
                        }}
                        placeholder="Allergy reminders or serving preferences (staff only)"
                        className="mt-1.5 w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment px-3.5 py-2.5 text-sm text-olive-nocturne focus:border-oxblood focus:outline-none"
                      />
                      <p className="mt-1 m-0 text-xs text-charcoal-olive/75">
                        Notes are shared with staff only and never exposed on
                        the public order tracking page.
                      </p>
                    </div>
                  </fieldset>

                  <div className="rounded-[2px] border border-olive-nocturne/25 bg-limestone/45 p-5">
                    <Eyebrow tone="oxblood">03 · Payment Method</Eyebrow>
                    <h2 className="mt-1.5 font-display text-2xl font-medium text-olive-nocturne">
                      Pay at Counter / Pickup
                    </h2>
                    <p className="mt-2 m-0 text-sm leading-relaxed text-charcoal-olive">
                      No online payment or card details are collected here.
                      Please pay at the cafe counter when collecting your pickup
                      order or when settling your dine-in table bill.
                    </p>
                  </div>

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
                      disabled={
                        isSubmitting ||
                        summary.hasUnavailableItems ||
                        bothFulfilmentsDisabled
                      }
                      className="w-full sm:w-auto"
                    >
                      {isSubmitting
                        ? 'Submitting Order...'
                        : 'Place Order (Pay at Counter)'}
                    </Button>

                    <LinkButton to="/menu" variant="secondary">
                      Back to Menu
                    </LinkButton>
                  </div>
                </form>
              </div>

              <aside className="lg:col-span-5">
                <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/40 p-6">
                  <Eyebrow tone="oxblood">Order Summary</Eyebrow>
                  <h2 className="mt-1.5 font-display text-2xl font-medium text-olive-nocturne">
                    Items ({String(summary.activeQuantity)})
                  </h2>

                  <ul className="mt-4 m-0 list-none divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15 p-0">
                    {summary.items.map((entry) => (
                      <li key={entry.item.lineId} className="py-3.5 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="m-0 font-semibold text-olive-nocturne">
                              {String(entry.item.quantity)} ×{' '}
                              {entry.item.itemName}
                            </p>
                            {entry.item.selectedOptions.length > 0 && (
                              <ul className="mt-1 m-0 list-none space-y-0.5 pl-0 text-xs text-charcoal-olive/80">
                                {entry.item.selectedOptions.map((opt) => (
                                  <li key={opt.optionId}>
                                    {opt.groupName}: {opt.optionName} (
                                    {formatPriceDeltaInr(opt.priceDeltaPaise)})
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <span className="shrink-0 font-semibold text-olive-nocturne">
                            {entry.isOrderable
                              ? formatPaiseToInr(entry.lineTotalPaise)
                              : 'Unavailable'}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-4 m-0 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-charcoal-olive">
                        Estimated subtotal
                      </dt>
                      <dd className="m-0 font-semibold text-olive-nocturne">
                        {formatPaiseToInr(summary.estimatedSubtotalPaise)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-xs text-charcoal-olive/85">
                      <dt>Tax rule</dt>
                      <dd className="m-0">
                        {settings.pricesIncludeTax
                          ? `Includes ${taxPercentLabel}% tax`
                          : `Plus ${taxPercentLabel}% tax`}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-4 m-0 border-t border-olive-nocturne/15 pt-3 text-xs leading-relaxed text-charcoal-olive/85">
                    The server validates availability, option rules, and
                    calculates authoritative integer-paise subtotal, tax, and
                    total when your order is created.
                  </p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
