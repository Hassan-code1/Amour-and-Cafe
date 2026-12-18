import { formatTime12h, getCafeNowStatus } from '@cafe/shared';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import {
  ensureGsapRegistered,
  gsap,
  shouldSkipMotion,
  useIsomorphicLayoutEffect,
} from '../../lib/motion';
import { EditorialRule } from '../ui/EditorialRule';
import { Eyebrow } from '../ui/Eyebrow';
import { POLICY_NAV_ITEMS, PRIMARY_NAV_ITEMS } from './navigation';

export function SiteFooter() {
  const { settings } = usePublicSettings();
  const footerRef = useRef<HTMLElement>(null);
  const nowStatus = getCafeNowStatus(settings);

  useIsomorphicLayoutEffect(() => {
    const footer = footerRef.current;
    if (!footer || shouldSkipMotion()) {
      return undefined;
    }

    const rect = footer.getBoundingClientRect();
    if (rect.bottom < 0 || !ensureGsapRegistered()) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      const cols = Array.from(footer.querySelectorAll('[data-anim-footer-col]'));
      const quoteBar = footer.querySelector('[data-anim-footer-quote-bar]');

      if (cols.length > 0) {
        gsap.from(cols, {
          y: 24,
          opacity: 0,
          duration: 0.8,
          stagger: 0.12,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: footer,
            start: 'top 88%',
            once: true,
          },
        });
      }

      if (quoteBar) {
        gsap.from(quoteBar, {
          scaleY: 0,
          transformOrigin: 'top center',
          duration: 0.7,
          delay: 0.15,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform',
          scrollTrigger: {
            trigger: footer,
            start: 'top 88%',
            once: true,
          },
        });
      }
    }, footer);

    return () => {
      ctx.revert();
    };
  }, []);

  const todaySummary = nowStatus.todayBlackout?.ordersBlocked &&
    nowStatus.todayBlackout.reservationsBlocked
    ? `Closed today (${nowStatus.todayBlackout.reason ?? 'Scheduled closure'})`
    : nowStatus.todayHours?.isOpen
      ? `Today: ${formatTime12h(nowStatus.todayHours.openTime)} – ${formatTime12h(nowStatus.todayHours.closeTime)}`
      : 'Closed today';

  return (
    <footer
      ref={footerRef}
      data-surface="dark"
      className="bg-olive-nocturne text-parchment border-t border-aged-brass/25"
    >
      <div className="editorial-container py-14 md:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:gap-12">
          <div data-anim-footer-col className="md:col-span-4 lg:col-span-5">
            <Eyebrow tone="brass">Ranpur · Near IIIT Kota</Eyebrow>
            <p className="mt-3 font-display text-3xl font-medium tracking-tight text-parchment">
              {settings.cafeName}
            </p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-parchment/80">
              {settings.tagline}
            </p>
            <p className="relative mt-4 max-w-md pl-3.5 text-xs leading-relaxed text-parchment/75">
              <span
                aria-hidden="true"
                data-anim-footer-quote-bar
                className="absolute top-0 bottom-0 left-0 w-[2px] origin-top bg-aged-brass/70"
              />
              Good coffee, warm plates, and a calm room to linger between
              classes, meetings, and quiet afternoons.
            </p>
          </div>

          <div data-anim-footer-col className="md:col-span-4 lg:col-span-4">
            <Eyebrow tone="brass">Visit &amp; Direct Contact</Eyebrow>
            <address className="mt-4 not-italic text-sm leading-relaxed text-parchment/85">
              <p className="m-0 break-words">{settings.address}</p>
              <p className="mt-2 m-0 text-aged-brass font-medium">
                {todaySummary}
              </p>
              <p className="mt-1 m-0 text-xs text-parchment/70">
                Timezone: {settings.timezone}
              </p>
            </address>

            <div className="mt-4 flex flex-col items-start gap-1 text-sm">
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="inline-flex min-h-[44px] items-center text-parchment underline-offset-4 hover:text-aged-brass hover:underline"
              >
                {settings.phone}
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="inline-flex min-h-[44px] items-center break-all text-parchment underline-offset-4 hover:text-aged-brass hover:underline"
              >
                {settings.email}
              </a>
            </div>
          </div>

          <div data-anim-footer-col className="md:col-span-8 lg:col-span-3">
            <div className="grid grid-cols-2 gap-8 lg:grid-cols-1 lg:gap-6">
              <div>
                <Eyebrow tone="brass">Explore</Eyebrow>
                <ul className="mt-3 m-0 list-none space-y-0.5 p-0">
                  {PRIMARY_NAV_ITEMS.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="group relative inline-flex min-h-[44px] items-center text-sm text-parchment/85 transition-colors hover:text-parchment"
                      >
                        <span>{item.label}</span>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-0 bottom-2.5 left-0 h-px origin-left scale-x-0 bg-aged-brass/85 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <Eyebrow tone="brass">Policies</Eyebrow>
                <ul className="mt-3 m-0 list-none space-y-0.5 p-0">
                  {POLICY_NAV_ITEMS.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className="group relative inline-flex min-h-[44px] items-center text-sm text-parchment/85 transition-colors hover:text-parchment"
                      >
                        <span>{item.label}</span>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-0 bottom-2.5 left-0 h-px origin-left scale-x-0 bg-aged-brass/85 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <EditorialRule tone="brass" className="my-8 opacity-40" />

        <div className="flex flex-col gap-3 text-xs text-parchment/70 sm:flex-row sm:items-center sm:justify-between">
          <p className="m-0">
            {settings.cafeName} · Near IIIT Kota, Ranpur, Kota ·{' '}
            {settings.isProvisional
              ? 'Registered legal entity details pending owner confirmation'
              : 'All rights reserved'}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              to="/policies#privacy"
              className="inline-flex min-h-[44px] items-center text-parchment/80 underline-offset-4 hover:text-parchment hover:underline"
            >
              Privacy
            </Link>
            <Link
              to="/policies#reservations"
              className="inline-flex min-h-[44px] items-center text-parchment/80 underline-offset-4 hover:text-parchment hover:underline"
            >
              Reservation Policy
            </Link>
            <Link
              to="/track"
              className="inline-flex min-h-[44px] items-center text-parchment/80 underline-offset-4 hover:text-parchment hover:underline"
            >
              Track / Cancel
            </Link>
            <Link
              to="/hours"
              className="inline-flex min-h-[44px] items-center text-parchment/80 underline-offset-4 hover:text-parchment hover:underline"
            >
              Opening Hours
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
