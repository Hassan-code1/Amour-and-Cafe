import {
  formatPaiseToInr,
  formatPriceDeltaInr,
  MAX_CART_LINE_QUANTITY,
} from '@cafe/shared';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../app/cart-store';
import { usePublicSettings } from '../../app/public-settings-store';
import { Button, LinkButton } from '../../components/ui/Button';
import { trapFocusKeyDown } from '../../components/ui/focus-utils';
import {
  AlertCircleIcon,
  CloseIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  TrashIcon,
} from '../../components/ui/Icons';

export function CartDrawer() {
  const {
    summary,
    isCartOpen,
    isSyncingMenu,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
    acknowledgePriceChanges,
    openEditCustomizer,
  } = useCart();
  const { settings } = usePublicSettings();

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isCartOpen) {
      return undefined;
    }

    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCart();
        return;
      }
      trapFocusKeyDown(event, drawerRef.current);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCartOpen, closeCart]);

  if (!isCartOpen) {
    return null;
  }

  const taxPercentLabel = (settings.taxRateBps / 100)
    .toFixed(2)
    .replace(/\.00$/, '');

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={closeCart}
        className="fixed inset-0 bg-olive-nocturne/60"
      />

      <div
        ref={drawerRef}
        id="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className="relative flex h-full w-full max-w-md flex-col border-l border-olive-nocturne/25 bg-parchment text-charcoal-olive shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-olive-nocturne/15 px-5 py-4 sm:px-6">
          <div>
            <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
              {settings.cafeName} · Order
            </p>
            <h2
              id="cart-drawer-title"
              className="mt-0.5 font-display text-2xl font-medium tabular-nums text-olive-nocturne"
            >
              Cart ({String(summary.totalQuantity)})
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeCart}
            aria-label="Close cart drawer"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/25 text-olive-nocturne transition-colors hover:bg-limestone/60"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 sm:px-6">
          {isSyncingMenu && (
            <p
              role="status"
              aria-live="polite"
              className="m-0 rounded-[2px] border border-olive-nocturne/15 bg-limestone/50 px-3 py-2 text-xs text-charcoal-olive"
            >
              Checking latest menu prices and item availability...
            </p>
          )}

          {summary.hasPriceChanges && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-[2px] border border-olive-nocturne/25 bg-limestone/60 p-3.5 text-xs text-olive-nocturne"
            >
              <p className="m-0 font-semibold">
                Menu prices changed since items were added.
              </p>
              <p className="mt-1 m-0 text-charcoal-olive">
                Your cart preview reflects the latest backend menu prices.
              </p>
              <button
                type="button"
                onClick={acknowledgePriceChanges}
                className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-oxblood underline underline-offset-4 hover:text-olive-nocturne"
              >
                Acknowledge updated prices
              </button>
            </div>
          )}

          {summary.hasUnavailableItems && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[2px] border border-oxblood/40 bg-oxblood/10 p-3.5 text-xs text-oxblood"
            >
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="m-0 font-medium">
                Some items in your cart are sold out or require updated options.
                Unavailable lines are excluded from the estimated subtotal.
              </p>
            </div>
          )}

          {summary.items.length === 0 ? (
            <div className="py-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[2px] border border-olive-nocturne/20 bg-limestone/50 text-olive-nocturne">
                <ShoppingBagIcon />
              </div>
              <h3 className="mt-4 font-display text-2xl font-medium text-olive-nocturne">
                Your cart is empty
              </h3>
              <p className="mt-2 text-sm text-charcoal-olive/85">
                Explore espresso, cold brews, and warm bakery selections from{' '}
                {settings.cafeName} to begin your order.
              </p>
              <div className="mt-6">
                <Link
                  to="/menu"
                  onClick={closeCart}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[2px] border border-oxblood bg-oxblood px-6 py-2.5 text-sm font-semibold tracking-[0.04em] text-parchment transition-colors hover:bg-oxblood/90"
                >
                  Browse Menu
                </Link>
              </div>
            </div>
          ) : (
            <ul className="m-0 list-none space-y-3 p-0">
              {summary.items.map((entry) => {
                const { item, status, statusMessage, liveMenuItem } = entry;
                const canIncrement =
                  entry.isOrderable && item.quantity < MAX_CART_LINE_QUANTITY;
                const canEditOptions =
                  Boolean(liveMenuItem) &&
                  Boolean(liveMenuItem?.isAvailable) &&
                  (liveMenuItem?.optionGroups.length ?? 0) > 0;

                return (
                  <li
                    key={item.lineId}
                    className={`rounded-[2px] border p-4 ${
                      entry.isOrderable
                        ? 'border-olive-nocturne/20 bg-parchment'
                        : 'border-oxblood/40 bg-oxblood/5'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="m-0 font-display text-xl font-medium text-olive-nocturne">
                          {item.itemName}
                        </h3>
                        <p className="mt-0.5 m-0 text-xs tabular-nums text-charcoal-olive/80">
                          {entry.priceChange ? (
                            <>
                              <span className="line-through opacity-70 mr-1.5">
                                {formatPaiseToInr(
                                  entry.priceChange.previousUnitPricePaise,
                                )}
                              </span>
                              <span className="font-semibold text-oxblood">
                                {formatPaiseToInr(
                                  entry.priceChange.currentUnitPricePaise,
                                )}{' '}
                                each (updated)
                              </span>
                            </>
                          ) : (
                            <span>
                              {formatPaiseToInr(entry.unitPricePaise)} each
                            </span>
                          )}
                        </p>
                      </div>

                      <p className="m-0 shrink-0 text-sm font-semibold tabular-nums text-olive-nocturne">
                        {entry.isOrderable
                          ? formatPaiseToInr(entry.lineTotalPaise)
                          : 'Unavailable'}
                      </p>
                    </div>

                    {item.selectedOptions.length > 0 && (
                      <ul className="mt-2.5 m-0 list-none space-y-0.5 border-l-2 border-olive-nocturne/20 pl-3 p-0 text-xs text-charcoal-olive/90">
                        {item.selectedOptions.map((opt) => (
                          <li key={opt.optionId}>
                            <span className="font-medium">{opt.groupName}:</span>{' '}
                            {opt.optionName}{' '}
                            <span className="tabular-nums text-charcoal-olive/70">
                              ({formatPriceDeltaInr(opt.priceDeltaPaise)})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {status !== 'available' && statusMessage && (
                      <p
                        role="alert"
                        className="mt-2.5 m-0 text-xs font-semibold text-oxblood"
                      >
                        {statusMessage}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-olive-nocturne/10 pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.itemName}`}
                          onClick={() => {
                            updateQuantity(item.lineId, item.quantity - 1);
                          }}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:bg-limestone/60"
                        >
                          <MinusIcon />
                        </button>

                        <span
                          aria-label={`Quantity for ${item.itemName}`}
                          className="min-w-[2rem] text-center text-sm font-semibold tabular-nums text-olive-nocturne"
                        >
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.itemName}`}
                          disabled={!canIncrement}
                          onClick={() => {
                            updateQuantity(item.lineId, item.quantity + 1);
                          }}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:bg-limestone/60 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <PlusIcon />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {canEditOptions && liveMenuItem && (
                          <button
                            type="button"
                            onClick={(event) => {
                              openEditCustomizer(
                                item.lineId,
                                liveMenuItem,
                                item.selectedOptions.map((opt) => opt.optionId),
                                item.quantity,
                                event.currentTarget,
                              );
                            }}
                            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[2px] px-2 text-xs font-semibold text-olive-nocturne underline underline-offset-4 hover:text-oxblood"
                          >
                            {status === 'option_unavailable' ||
                            status === 'options_changed'
                              ? 'Update options'
                              : 'Edit options'}
                          </button>
                        )}

                        <button
                          type="button"
                          aria-label={`Remove ${item.itemName} from cart`}
                          onClick={() => {
                            removeItem(item.lineId);
                          }}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/20 px-2.5 text-xs font-medium text-oxblood hover:bg-oxblood/10"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {summary.items.length > 0 && (
          <div className="border-t border-olive-nocturne/15 bg-limestone/45 px-5 py-4 space-y-3 sm:px-6">
            <dl className="m-0 space-y-1.5 text-sm">
              <div className="flex items-baseline justify-between">
                <dt className="font-medium tabular-nums text-charcoal-olive">
                  Estimated item subtotal ({String(summary.activeQuantity)}{' '}
                  {summary.activeQuantity === 1 ? 'item' : 'items'})
                </dt>
                <dd className="m-0 text-lg font-semibold tabular-nums text-olive-nocturne">
                  {formatPaiseToInr(summary.estimatedSubtotalPaise)}
                </dd>
              </div>
            </dl>

            <p className="m-0 text-xs leading-relaxed tabular-nums text-charcoal-olive/85">
              {settings.pricesIncludeTax
                ? `Menu prices include ${taxPercentLabel}% tax.`
                : `Estimated tax (${taxPercentLabel}%) will be calculated at checkout.`}{' '}
              Final prices, availability, and totals are recalculated
              authoritatively by the server during checkout.
            </p>

            <div className="rounded-[2px] border border-olive-nocturne/20 bg-parchment px-3.5 py-2.5 text-xs text-charcoal-olive">
              {summary.hasUnavailableItems
                ? 'Remove or update unavailable items above before proceeding to checkout.'
                : 'Pay at the counter on pickup or at your table. Your cart stays saved on this device.'}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <Button
                variant="secondary"
                onClick={clearCart}
                className="flex-1"
              >
                Clear Cart
              </Button>
              {summary.hasUnavailableItems || summary.activeQuantity === 0 ? (
                <Button
                  variant="primary"
                  disabled
                  className="flex-1"
                >
                  Proceed to Checkout
                </Button>
              ) : (
                <LinkButton
                  to="/checkout"
                  variant="primary"
                  onClick={closeCart}
                  className="flex-1"
                >
                  Proceed to Checkout
                </LinkButton>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
