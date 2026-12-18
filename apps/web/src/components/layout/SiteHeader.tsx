import { formatPaiseToInr } from '@cafe/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../../app/cart-store';
import { usePublicSettings } from '../../app/public-settings-store';
import { useTrack } from '../../app/track-store';
import { ClockIcon, MenuIcon, ShoppingBagIcon } from '../ui/Icons';
import { MobileNavDrawer } from './MobileNavDrawer';
import { PRIMARY_NAV_ITEMS } from './navigation';

export function SiteHeader() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { settings } = usePublicSettings();
  const { summary, openCart } = useCart();
  const { activeBookings, openDrawer: openTrackDrawer } = useTrack();

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleClose = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-parchment transition-[border-color,box-shadow] duration-200 ${
        isScrolled
          ? 'border-olive-nocturne/30 shadow-[0_1px_0_rgba(36,40,32,0.08)]'
          : 'border-olive-nocturne/15'
      }`}
    >
      <div className="editorial-container flex min-h-[76px] items-center justify-between gap-4 py-4">
        <div className="min-w-0">
          <Link
            to="/"
            className="group inline-flex min-h-[44px] flex-col justify-center text-olive-nocturne no-underline"
          >
            <span className="font-display text-2xl leading-none font-semibold tracking-tight break-words transition-colors group-hover:text-oxblood sm:text-[28px]">
              {settings.cafeName}
            </span>
            <span className="mt-1 hidden text-[10px] font-semibold uppercase tracking-[0.22em] text-charcoal-olive/70 sm:block">
              Ranpur · Kota
            </span>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-4 md:flex lg:gap-6"
        >
          {PRIMARY_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `inline-flex min-h-[44px] items-center whitespace-nowrap text-sm font-medium tracking-[0.02em] transition-colors ${
                  isActive
                    ? 'text-olive-nocturne underline decoration-oxblood decoration-2 underline-offset-8'
                    : 'text-charcoal-olive hover:text-olive-nocturne hover:underline hover:decoration-olive-nocturne/40 hover:underline-offset-8'
                }`
              }
            >
              <span className="lg:hidden">{item.shortLabel ?? item.label}</span>
              <span className="hidden lg:inline">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={(event) => {
              openTrackDrawer({ triggerElement: event.currentTarget });
            }}
            aria-label={
              activeBookings.length > 0
                ? `Open Track & Cancel drawer, ${String(activeBookings.length)} active`
                : 'Open Track & Cancel drawer'
            }
            className="hidden min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[2px] border border-olive-nocturne/20 bg-parchment px-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-olive-nocturne transition-colors hover:border-aged-brass hover:bg-limestone/45 sm:inline-flex"
          >
            <ClockIcon className="h-3.5 w-3.5 text-oxblood" />
            <span>Track</span>
            {activeBookings.length > 0 && (
              <span className="inline-flex min-w-[1.2rem] items-center justify-center rounded-[2px] bg-aged-brass px-1 py-0.5 text-[10px] font-bold tabular-nums text-olive-nocturne">
                {activeBookings.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={(event) => {
              openCart(event.currentTarget);
            }}
            aria-label={
              summary.totalQuantity > 0
                ? `Open cart, ${String(summary.totalQuantity)} items, estimated subtotal ${formatPaiseToInr(summary.estimatedSubtotalPaise)}`
                : 'Open cart, empty'
            }
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[2px] border border-olive-nocturne/25 bg-parchment px-3 text-sm font-semibold text-olive-nocturne transition-colors hover:border-olive-nocturne hover:bg-limestone/50"
          >
            <ShoppingBagIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            <span
              className={`inline-flex min-w-[1.35rem] items-center justify-center rounded-[2px] px-1.5 py-0.5 text-xs font-semibold ${
                summary.totalQuantity > 0
                  ? 'bg-oxblood text-parchment'
                  : 'bg-limestone text-olive-nocturne'
              }`}
            >
              {summary.totalQuantity}
            </span>
          </button>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => {
              setDrawerOpen(true);
            }}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Open navigation menu"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[2px] border border-olive-nocturne/25 bg-parchment px-3 text-olive-nocturne transition-colors hover:bg-limestone/50 md:hidden"
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      <MobileNavDrawer
        isOpen={drawerOpen}
        onClose={handleClose}
        triggerRef={triggerRef}
      />
    </header>
  );
}
