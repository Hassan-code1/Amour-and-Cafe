import { formatPaiseToInr } from '@cafe/shared';
import { useCart } from '../../app/cart-store';
import { ShoppingBagIcon } from '../../components/ui/Icons';

export function MobileCartBar() {
  const { summary, isCartOpen, customizationState, openCart } = useCart();

  if (summary.totalQuantity === 0 || isCartOpen || customizationState) {
    return null;
  }

  return (
    <div
      data-surface="dark"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-aged-brass/35 bg-olive-nocturne px-4 py-3 text-parchment shadow-lg md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.14em] tabular-nums text-aged-brass">
            {String(summary.totalQuantity)}{' '}
            {summary.totalQuantity === 1 ? 'item' : 'items'} in cart
          </p>
          <p className="m-0 text-sm font-semibold tabular-nums text-parchment">
            Est. {formatPaiseToInr(summary.estimatedSubtotalPaise)}
          </p>
        </div>

        <button
          type="button"
          onClick={(event) => {
            openCart(event.currentTarget);
          }}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-[2px] border border-parchment bg-parchment px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-olive-nocturne hover:bg-limestone"
        >
          <ShoppingBagIcon className="h-4 w-4" />
          <span>View Cart</span>
        </button>
      </div>
    </div>
  );
}
