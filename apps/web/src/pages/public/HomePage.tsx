import {
  DAY_OF_WEEK_LABELS,
  formatTime12h,
  getCafeNowStatus,
} from '@cafe/shared';
import { Link } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { TestimonialsSection } from '../../components/sections/TestimonialsSection';
import { VisitCampusSection } from '../../components/sections/VisitCampusSection';
import { LinkButton } from '../../components/ui/Button';
import { EditorialImage } from '../../components/ui/EditorialImage';
import { EditorialRule } from '../../components/ui/EditorialRule';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  ArrowRightIcon,
  ClockIcon,
} from '../../components/ui/Icons';
import { BRAND_MEDIA } from '../../lib/brand-media';
import {
  EditorialReveal,
  HeroChoreography,
  MagneticHairlineButton,
  ParallaxFrame,
} from '../../lib/motion';

export function HomePage() {
  const { settings } = usePublicSettings();
  const nowStatus = getCafeNowStatus(settings);
  const todayLabel = DAY_OF_WEEK_LABELS[nowStatus.dayOfWeek] ?? 'Today';

  const todayHoursLabel =
    nowStatus.todayBlackout?.ordersBlocked &&
    nowStatus.todayBlackout.reservationsBlocked
      ? `Closed today (${nowStatus.todayBlackout.reason ?? 'Scheduled holiday'})`
      : nowStatus.todayHours?.isOpen
        ? `${formatTime12h(nowStatus.todayHours.openTime)} – ${formatTime12h(nowStatus.todayHours.closeTime)}`
        : 'Closed today';

  return (
    <>
      <section
        data-surface="dark"
        className="border-b border-aged-brass/25 bg-olive-nocturne text-parchment"
      >
        <HeroChoreography className="editorial-container py-12 md:py-20 lg:py-24">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:items-center lg:gap-14">
            <div className="min-w-0 md:col-span-5 lg:col-span-7">
              <div data-hero-item>
                <Eyebrow tone="brass">Ranpur · Near IIIT Kota</Eyebrow>
              </div>

              <h1
                data-hero-item
                className="mt-5 break-words font-display text-[42px] leading-[1.03] font-medium tracking-tight text-parchment sm:text-[58px] lg:text-[82px]"
              >
                {settings.cafeName}
              </h1>

              <p
                data-hero-item
                className="mt-6 max-w-xl font-display text-2xl italic leading-snug text-parchment/90 md:text-[30px]"
              >
                {settings.tagline}
              </p>

              <p
                data-hero-item
                className="mt-5 max-w-xl text-sm leading-relaxed text-parchment/80 md:text-base"
              >
                {settings.storyCopy}
              </p>

              <div
                data-hero-item
                className="mt-8 flex flex-wrap items-center gap-4"
              >
                <MagneticHairlineButton>
                  <LinkButton to="/menu" variant="on-dark">
                    <span>Browse Menu</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </MagneticHairlineButton>

                <MagneticHairlineButton>
                  <LinkButton to="/reserve" variant="secondary-on-dark">
                    <span>Reserve a Table</span>
                  </LinkButton>
                </MagneticHairlineButton>

                <MagneticHairlineButton showHairline hairlineTone="brass">
                  <Link
                    to="/location"
                    className="inline-flex min-h-[44px] items-center gap-2 border-b border-aged-brass/65 px-1 py-2 text-sm font-medium text-parchment transition-colors hover:border-aged-brass hover:text-aged-brass"
                  >
                    <span>Directions</span>
                  </Link>
                </MagneticHairlineButton>

                <MagneticHairlineButton showHairline hairlineTone="brass">
                  <Link
                    to="/hours"
                    className="inline-flex min-h-[44px] items-center gap-2 border-b border-aged-brass/65 px-1 py-2 text-sm font-medium text-parchment transition-colors hover:border-aged-brass hover:text-aged-brass"
                  >
                    <ClockIcon className="h-4 w-4 text-aged-brass" />
                    <span>Opening Hours</span>
                  </Link>
                </MagneticHairlineButton>
              </div>

              <div data-hero-item>
                <EditorialRule tone="brass" className="my-8 opacity-35" />

                <dl className="m-0 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold uppercase tracking-[0.16em] text-aged-brass">
                      {todayLabel} Service
                    </dt>
                    <dd className="mt-1.5 m-0 text-sm tabular-nums text-parchment/90">
                      <span className="font-semibold">
                        {nowStatus.isOpenNow ? 'Open now' : 'Currently closed'}
                      </span>{' '}
                      · {todayHoursLabel}
                    </dd>
                  </div>

                  <div>
                    <dt className="font-semibold uppercase tracking-[0.16em] text-aged-brass">
                      Location
                    </dt>
                    <dd className="mt-1.5 m-0 break-words text-sm text-parchment/90">
                      {settings.address}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div data-hero-frame className="md:col-span-3 lg:col-span-5">
              <EditorialImage
                photo={BRAND_MEDIA.heroExterior}
                tone="on-dark"
                loading="eager"
                fetchPriority="high"
              />
            </div>
          </div>
        </HeroChoreography>
      </section>

      <section
        aria-labelledby="home-story-heading"
        className="bg-parchment py-16 md:py-24"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className="md:col-span-3 lg:col-span-4">
              <Eyebrow tone="oxblood">01 · The Space</Eyebrow>
              <h2
                id="home-story-heading"
                className="mt-3 font-display text-[32px] leading-[1.1] font-medium text-olive-nocturne md:text-[40px]"
              >
                A calm room built for lingering.
              </h2>

              <p className="mt-5 text-sm leading-relaxed text-charcoal-olive/90">
                Set steps from the IIIT Kota campus in Ranpur, Amour and Cafe pairs
                sunlit tall windows with warm walnut tables, quiet oxblood
                banquettes, and an unhurried espresso counter.
              </p>

              <p className="mt-4 text-sm leading-relaxed text-charcoal-olive/85">
                Drop in for a quick morning coffee before class, settle in with a
                notebook for the afternoon, or save a table with friends.
              </p>

              <div className="mt-6">
                <MagneticHairlineButton showHairline hairlineTone="oxblood">
                  <LinkButton to="/about" variant="editorial">
                    <span>Read Our Story</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </MagneticHairlineButton>
              </div>
            </EditorialReveal>

            <EditorialReveal
              delay={0.08}
              className="md:col-span-5 lg:col-span-7 lg:col-start-6"
            >
              <ParallaxFrame>
                <EditorialImage photo={BRAND_MEDIA.diningRoom} tone="on-light" />
              </ParallaxFrame>
            </EditorialReveal>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-craft-heading"
        className="border-y border-olive-nocturne/15 bg-limestone/45 py-16 md:py-24"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <EditorialReveal className="md:col-span-4 lg:col-span-5">
              <ParallaxFrame distance={14}>
                <EditorialImage photo={BRAND_MEDIA.latteTable} tone="on-light" />
              </ParallaxFrame>
            </EditorialReveal>

            <EditorialReveal
              delay={0.08}
              className="md:col-span-4 lg:col-span-6 lg:col-start-7"
            >
              <Eyebrow tone="oxblood">02 · Coffee &amp; Kitchen</Eyebrow>
              <h2
                id="home-craft-heading"
                className="mt-3 font-display text-[32px] leading-[1.1] font-medium text-olive-nocturne md:text-[40px]"
              >
                Honest cups, warm pastry, and clear ordering.
              </h2>

              <p className="mt-4 text-base leading-relaxed text-charcoal-olive">
                From double-shot lattes and slow-steeped cold brews to crisp butter
                croissants warmed to order, every item on our menu can be
                customized for your table or ordered ahead for counter pickup.
              </p>

              <dl className="mt-7 m-0 divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15 text-sm">
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="font-medium text-olive-nocturne">
                    Counter Pickup
                  </dt>
                  <dd className="m-0 tabular-nums text-charcoal-olive">
                    {settings.pickupEnabled
                      ? `Prepared fresh in ~${String(settings.pickupLeadTimeMinutes)} mins`
                      : 'Check with counter'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="font-medium text-olive-nocturne">
                    Dine-In Service
                  </dt>
                  <dd className="m-0 text-charcoal-olive">
                    {settings.dineInEnabled
                      ? 'Order from your table · Pay at counter'
                      : 'Currently unavailable'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="font-medium text-olive-nocturne">
                    Table Reservations
                  </dt>
                  <dd className="m-0 tabular-nums text-charcoal-olive">
                    Up to {String(settings.maxPartySize)} guests ·{' '}
                    {String(settings.slotDurationMinutes)} min seating
                  </dd>
                </div>
              </dl>

              <div className="mt-7 flex flex-wrap gap-3">
                <MagneticHairlineButton>
                  <LinkButton to="/menu" variant="primary">
                    <span>Explore the Menu</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </MagneticHairlineButton>
                <MagneticHairlineButton>
                  <LinkButton to="/reserve" variant="secondary">
                    <span>Book a Table</span>
                  </LinkButton>
                </MagneticHairlineButton>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-next-heading"
        className="bg-parchment py-14 md:py-18"
      >
        <EditorialReveal className="editorial-container">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <Eyebrow tone="oxblood">Table Seating &amp; Ordering</Eyebrow>
              <h2
                id="home-next-heading"
                className="mt-2 font-display text-[30px] leading-tight font-medium text-olive-nocturne md:text-[36px]"
              >
                Pull up a chair or order ahead for pickup
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-charcoal-olive/90">
                Browse the live menu to customize your drink for dine-in or
                counter pickup, or check today&apos;s open seating windows for
                groups and study tables.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:col-start-9 lg:justify-end">
              <MagneticHairlineButton showHairline hairlineTone="oxblood">
                <LinkButton to="/menu" variant="editorial">
                  <span>Explore Menu</span>
                  <ArrowRightIcon />
                </LinkButton>
              </MagneticHairlineButton>
              <MagneticHairlineButton>
                <LinkButton to="/reserve" variant="primary">
                  <span>Reserve a Table</span>
                </LinkButton>
              </MagneticHairlineButton>
            </div>
          </div>
        </EditorialReveal>
      </section>

      <TestimonialsSection />

      <VisitCampusSection />
    </>
  );
}
