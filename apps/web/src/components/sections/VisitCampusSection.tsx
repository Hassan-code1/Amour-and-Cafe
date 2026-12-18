import {
  DAY_OF_WEEK_LABELS,
  formatTime12h,
  getCafeNowStatus,
} from '@cafe/shared';
import { Link } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { MagneticHairlineButton } from '../../lib/motion';
import { AnchorButton, LinkButton } from '../ui/Button';
import { Eyebrow } from '../ui/Eyebrow';
import {
  ArrowRightIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PhoneIcon,
} from '../ui/Icons';

export function VisitCampusSection() {
  const { settings } = usePublicSettings();
  const nowStatus = getCafeNowStatus(settings);
  const todayLabel = DAY_OF_WEEK_LABELS[nowStatus.dayOfWeek] ?? 'Today';

  const todayHoursLabel =
    nowStatus.todayBlackout?.ordersBlocked &&
    nowStatus.todayBlackout.reservationsBlocked
      ? `Closed today (${nowStatus.todayBlackout.reason ?? 'Scheduled closure'})`
      : nowStatus.todayHours?.isOpen
        ? `${formatTime12h(nowStatus.todayHours.openTime)} – ${formatTime12h(nowStatus.todayHours.closeTime)}`
        : 'Closed today';

  return (
    <section
      aria-labelledby="home-visit-campus-heading"
      data-surface="light"
      data-anim-section="visit"
      className="bg-parchment py-16 text-charcoal-olive md:py-24"
    >
      <div className="editorial-container">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:items-stretch lg:gap-12">
          <div
            data-anim-visit-left
            className="flex flex-col justify-between md:col-span-4 lg:col-span-6"
          >
            <div>
              <Eyebrow tone="oxblood">Visit Us · Ranpur, Kota</Eyebrow>
              <h2
                id="home-visit-campus-heading"
                data-anim-visit-title
                className="mt-3 pb-1 m-0 font-display text-[34px] leading-[1.12] font-medium text-olive-nocturne md:text-[44px]"
              >
                Steps from IIIT Kota, built for quiet work and warm company.
              </h2>

              <dl data-anim-visit-list className="mt-7 m-0 text-sm">
                <div>
                  <span
                    aria-hidden="true"
                    data-anim-visit-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                  <div
                    data-anim-visit-row
                    className="flex items-start gap-3 py-4"
                  >
                    <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-olive/75">
                        Campus Address
                      </dt>
                      <dd className="mt-1 m-0 break-words font-medium leading-relaxed text-olive-nocturne">
                        {settings.address}
                      </dd>
                    </div>
                  </div>
                </div>

                <div>
                  <span
                    aria-hidden="true"
                    data-anim-visit-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                  <div
                    data-anim-visit-row
                    className="flex items-start gap-3 py-4"
                  >
                    <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                    <div className="min-w-0 flex-1">
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-olive/75">
                        Live Opening Hours ({todayLabel})
                      </dt>
                      <dd className="mt-1 m-0 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold tabular-nums text-olive-nocturne">
                          {nowStatus.isOpenNow ? 'Open now' : 'Currently closed'}{' '}
                          · {todayHoursLabel}
                        </span>
                        <Link
                          to="/hours"
                          className="text-xs font-semibold text-oxblood underline-offset-4 hover:underline"
                        >
                          Full weekly hours
                        </Link>
                      </dd>
                    </div>
                  </div>
                </div>

                <div>
                  <span
                    aria-hidden="true"
                    data-anim-visit-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                  <div
                    data-anim-visit-row
                    className="flex items-start gap-3 py-4"
                  >
                    <PhoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-oxblood" />
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-olive/75">
                        Counter &amp; Table Inquiries
                      </dt>
                      <dd className="mt-1 m-0">
                        <a
                          href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                          className="inline-flex min-h-[36px] items-center font-semibold tabular-nums text-olive-nocturne underline-offset-4 hover:text-oxblood hover:underline"
                        >
                          {settings.phone}
                        </a>
                      </dd>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    data-anim-visit-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                </div>
              </dl>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  data-anim-visit-box
                  className="rounded-[2px] border border-olive-nocturne/15 bg-limestone/45 p-4"
                >
                  <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.15em] text-oxblood">
                    Study &amp; Work Tables
                  </p>
                  <p className="mt-1.5 m-0 text-xs leading-relaxed text-charcoal-olive">
                    Communal walnut tables with dedicated power outlets and
                    complimentary campus-grade Wi-Fi.
                  </p>
                </div>

                <div
                  data-anim-visit-box
                  className="rounded-[2px] border border-olive-nocturne/15 bg-limestone/45 p-4"
                >
                  <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.15em] text-oxblood">
                    Takeaway Express Counter
                  </p>
                  <p className="mt-1.5 m-0 text-xs leading-relaxed text-charcoal-olive">
                    Order ahead online for{' '}
                    <span className="tabular-nums font-semibold">
                      ~{String(settings.pickupLeadTimeMinutes)} min
                    </span>{' '}
                    counter pickup between classes.
                  </p>
                </div>
              </div>
            </div>

            <div
              data-anim-visit-ctas
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              {settings.mapUrl ? (
                <MagneticHairlineButton>
                  <AnchorButton
                    href={settings.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="primary"
                  >
                    <span>Get Directions</span>
                    <ExternalLinkIcon />
                  </AnchorButton>
                </MagneticHairlineButton>
              ) : (
                <MagneticHairlineButton>
                  <LinkButton to="/location" variant="primary">
                    <span>Get Directions</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </MagneticHairlineButton>
              )}

              <MagneticHairlineButton>
                <LinkButton to="/location" variant="secondary">
                  <span>Campus Access &amp; Landmarks</span>
                  <ArrowRightIcon />
                </LinkButton>
              </MagneticHairlineButton>
            </div>
          </div>

          <div
            data-anim-pin-perspective
            className="md:col-span-4 lg:col-span-5 lg:col-start-8"
            style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
          >
            <div
              data-surface="dark"
              data-anim-pin-card
              className="relative flex h-full min-h-[340px] flex-col justify-between overflow-hidden rounded-[2px] border border-aged-brass/40 bg-olive-nocturne p-7 text-parchment md:p-9"
            >
              <div
                aria-hidden="true"
                data-anim-pin-grid
                className="pointer-events-none absolute -inset-y-8 inset-x-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(182, 154, 112, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(182, 154, 112, 0.35) 1px, transparent 1px)',
                  backgroundSize: '40px 40px',
                }}
              />

              <div className="relative z-10 flex items-start justify-between gap-4 border-b border-aged-brass/30 pb-5">
                <div>
                  <Eyebrow tone="brass">Architectural Site Pin</Eyebrow>
                  <p className="mt-2 m-0 font-display text-2xl font-medium text-parchment md:text-3xl">
                    {settings.cafeName}
                  </p>
                </div>
                <span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border border-aged-brass/60 bg-olive-nocturne text-aged-brass">
                  <span
                    aria-hidden="true"
                    data-anim-pin-ring
                    className="pointer-events-none absolute inset-0 rounded-[2px] border border-aged-brass/55"
                  />
                  <MapPinIcon className="relative z-10 h-5 w-5" />
                </span>
              </div>

              <div className="relative z-10 my-8 pl-4">
                <span
                  aria-hidden="true"
                  data-anim-coord-bar
                  className="absolute top-0 bottom-0 left-0 w-[2px] origin-top bg-aged-brass/75"
                />
                <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.18em] text-aged-brass">
                  Coordinates
                </p>
                <p className="mt-1.5 m-0 font-display text-2xl font-medium tabular-nums tracking-wide text-parchment sm:text-3xl">
                  25.0498° N, 75.8330° E
                </p>
                <p className="mt-1 m-0 text-xs font-semibold uppercase tracking-[0.16em] text-parchment/80">
                  RIICO Ranpur · Kuber Extension
                </p>
              </div>

              <div className="relative z-10 border-t border-aged-brass/30 pt-5">
                <dl className="m-0 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="uppercase tracking-[0.14em] text-aged-brass">
                      District
                    </dt>
                    <dd className="mt-1 m-0 text-sm text-parchment/90">
                      Kota, Rajasthan · 325003
                    </dd>
                  </div>
                  <div>
                    <dt className="uppercase tracking-[0.14em] text-aged-brass">
                      Campus Gate
                    </dt>
                    <dd className="mt-1 m-0 text-sm text-parchment/90">
                      IIIT Kota, SPL-269
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <Link
                    to="/location"
                    className="inline-flex min-h-[44px] items-center gap-2 border-b border-aged-brass pb-1 text-xs font-semibold uppercase tracking-[0.14em] text-parchment transition-colors hover:text-aged-brass"
                  >
                    <span>Open Arrival Guide</span>
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
