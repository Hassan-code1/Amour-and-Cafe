import { useEffect, useRef, type RefObject } from 'react';
import { NavLink } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { useTrack } from '../../app/track-store';
import { trapFocusKeyDown } from '../ui/focus-utils';
import { CloseIcon } from '../ui/Icons';
import { POLICY_NAV_ITEMS, PRIMARY_NAV_ITEMS } from './navigation';

export function MobileNavDrawer({
  isOpen,
  onClose,
  triggerRef,
}: {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const { settings } = usePublicSettings();
  const { activeBookings, openDrawer: openTrackDrawer } = useTrack();

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
          return;
        }

        if (event.key === 'Tab') {
          trapFocusKeyDown(event, drawerRef.current);
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = previousOverflow;
        document.removeEventListener('keydown', handleKeyDown);
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
    return undefined;
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-olive-nocturne/60"
      />

      <div
        ref={drawerRef}
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        data-surface="dark"
        className="relative ml-auto flex h-full w-full max-w-sm flex-col justify-between overflow-y-auto border-l border-aged-brass/30 bg-olive-nocturne px-6 py-6 text-parchment"
      >
        <div>
          <div className="flex items-center justify-between gap-4 border-b border-aged-brass/25 pb-4">
            <div>
              <span className="block font-display text-2xl font-medium tracking-tight text-parchment">
                {settings.cafeName}
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-aged-brass">
                Ranpur · Kota
              </span>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] border border-aged-brass/40 text-parchment transition-colors hover:bg-parchment/10"
            >
              <CloseIcon />
            </button>
          </div>

          <nav aria-label="Mobile navigation" className="mt-6">
            <ul className="m-0 list-none space-y-1 p-0">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex min-h-[48px] items-center justify-between border-b border-parchment/10 py-2 font-display text-2xl transition-colors ${
                        isActive
                          ? 'text-aged-brass underline decoration-aged-brass underline-offset-8'
                          : 'text-parchment hover:text-aged-brass'
                      }`
                    }
                  >
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => {
                onClose();
                openTrackDrawer();
              }}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-[2px] border border-aged-brass/60 bg-parchment/10 px-4 py-2.5 text-sm font-semibold text-parchment transition-colors hover:border-aged-brass hover:bg-parchment/15"
            >
              <span>Track / Cancel Drawer</span>
              {activeBookings.length > 0 && (
                <span className="rounded-[2px] bg-aged-brass px-2 py-0.5 text-xs font-bold tabular-nums text-olive-nocturne">
                  {activeBookings.length} active
                </span>
              )}
            </button>
          </div>

          <div className="mt-8 border-t border-aged-brass/25 pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-aged-brass">
              Policies &amp; Legal
            </p>
            <ul className="mt-2 m-0 list-none space-y-1 p-0">
              {POLICY_NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onClose}
                    className="inline-flex min-h-[44px] items-center text-sm text-parchment/85 hover:text-parchment hover:underline"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-aged-brass/25 pt-5 text-xs text-parchment/80">
          <p className="m-0 font-medium text-parchment">{settings.address}</p>
          <p className="mt-2 m-0">
            <a
              href={`tel:${settings.phone.replace(/\s+/g, '')}`}
              className="inline-flex min-h-[44px] items-center text-parchment underline-offset-4 hover:underline"
            >
              {settings.phone}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
