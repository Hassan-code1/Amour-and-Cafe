import { useLocation } from 'react-router-dom';
import {
  formatBookingStatusLabel,
  useTrack,
} from '../../app/track-store';
import { LinkButton } from '../../components/ui/Button';
import { ArrowRightIcon, ClockIcon } from '../../components/ui/Icons';

export function ActiveBookingBanner() {
  const { pathname } = useLocation();
  const { activeBookings, openDrawer } = useTrack();

  if (
    activeBookings.length === 0 ||
    pathname === '/track' ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/orders/track/') ||
    pathname.startsWith('/reservations/track/')
  ) {
    return null;
  }

  const latest = activeBookings[0];
  if (!latest) {
    return null;
  }

  const extraCount = activeBookings.length - 1;
  const statusLabel = formatBookingStatusLabel(latest.kind, latest.status);

  return (
    <aside
      aria-label="Active order or reservation"
      className="border-b border-aged-brass/55 bg-parchment text-olive-nocturne"
    >
      <div className="editorial-container flex flex-wrap items-center justify-between gap-3 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-oxblood">
            <ClockIcon className="h-3.5 w-3.5 text-aged-brass" />
            <span>
              {latest.kind === 'ORDER' ? 'Active Order' : 'Table Reservation'}
            </span>
          </span>

          <span className="font-semibold tabular-nums tracking-wide text-olive-nocturne">
            {latest.code}
          </span>

          <span className="rounded-[2px] border border-aged-brass/70 bg-limestone/65 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-olive-nocturne">
            {statusLabel}
          </span>

          <span className="truncate text-xs text-charcoal-olive">
            {latest.summaryLabel}
            {extraCount > 0 ? ` · +${String(extraCount)} more` : ''}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={(event) => {
              openDrawer({
                code: latest.code,
                triggerElement: event.currentTarget,
              });
            }}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[2px] border border-oxblood bg-oxblood px-3 py-1.5 text-xs font-semibold tracking-[0.04em] text-parchment transition-colors hover:bg-oxblood/90"
          >
            <span>Track / Cancel</span>
          </button>

          <LinkButton
            to={`/track?code=${encodeURIComponent(latest.code)}`}
            variant="secondary"
            className="min-h-[36px] px-3 py-1.5 text-xs"
          >
            <span>Full View</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </LinkButton>
        </div>
      </div>
    </aside>
  );
}
