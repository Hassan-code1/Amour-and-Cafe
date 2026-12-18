import {
  DAY_OF_WEEK_LABELS,
  formatTime12h,
  getCafeNowStatus,
  type MenuItemDto,
} from '@cafe/shared';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../app/cart-store';
import { usePublicSettings } from '../../app/public-settings-store';
import { TestimonialsSection } from '../../components/sections/TestimonialsSection';
import { VisitCampusSection } from '../../components/sections/VisitCampusSection';
import { LinkButton } from '../../components/ui/Button';
import { EditorialImage } from '../../components/ui/EditorialImage';
import { EditorialRule } from '../../components/ui/EditorialRule';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { ArrowRightIcon, ClockIcon } from '../../components/ui/Icons';
import { PhotoCursorPill } from '../../components/ui/PhotoCursorPill';
import { MenuItemCard } from '../../features/menu/MenuItemCard';
import { useHomeScrollChoreography } from '../../hooks/useHomeScrollChoreography';
import { fetchPublicMenu } from '../../lib/api';
import { BRAND_MEDIA } from '../../lib/brand-media';
import { MagneticHairlineButton, refreshScrollTriggers } from '../../lib/motion';

const SPACE_PARAGRAPH_ONE =
  'Set steps from the IIIT Kota campus in Ranpur, Amour and Cafe pairs sunlit tall windows with warm walnut tables, quiet oxblood banquettes, and an unhurried espresso counter.';

const SPACE_PARAGRAPH_TWO =
  'Drop in for a quick morning coffee before class, settle in with a notebook for the afternoon, or save a table with friends.';

function renderInkWords(text: string) {
  const words = text.split(' ');
  return words.map((word, index) => (
    <Fragment key={`${word}-${String(index)}`}>
      <span className="inline-block" data-anim-ink-word>
        {word}
      </span>
      {index < words.length - 1 ? ' ' : ''}
    </Fragment>
  ));
}

export function HomePage() {
  const { settings, status: settingsStatus } = usePublicSettings();
  const { syncMenuCatalog, openAddCustomizer, addItem } = useCart();
  const rootRef = useRef<HTMLDivElement>(null);
  const [featuredItems, setFeaturedItems] = useState<readonly MenuItemDto[]>(
    [],
  );
  const [recentlyAddedItemId, setRecentlyAddedItemId] = useState<string | null>(
    null,
  );
  const nowStatus = getCafeNowStatus(settings);
  const todayLabel = DAY_OF_WEEK_LABELS[nowStatus.dayOfWeek] ?? 'Today';

  useEffect(() => {
    if (typeof window === 'undefined' || settingsStatus === 'loading') {
      return undefined;
    }
    const controller = new AbortController();
    fetchPublicMenu({}, controller.signal)
      .then((catalog) => {
        syncMenuCatalog(catalog.items);
        const featured = catalog.items.filter((item) => item.isFeatured);
        setFeaturedItems((featured.length > 0 ? featured : catalog.items).slice(0, 6));
        window.requestAnimationFrame(() => {
          refreshScrollTriggers(true);
        });
      })
      .catch(() => {
        // Keep editorial homepage resilient if menu service is unavailable
      });

    return () => {
      controller.abort();
    };
  }, [syncMenuCatalog, settingsStatus]);

  const handleQuickAdd = useCallback(
    (item: MenuItemDto) => {
      const result = addItem(item, [], 1);
      if (result.ok) {
        setRecentlyAddedItemId(item.id);
        window.setTimeout(() => {
          setRecentlyAddedItemId((prev) => (prev === item.id ? null : prev));
        }, 1800);
      }
    },
    [addItem],
  );

  const todayHoursLabel =
    nowStatus.todayBlackout?.ordersBlocked &&
    nowStatus.todayBlackout.reservationsBlocked
      ? `Closed today (${nowStatus.todayBlackout.reason ?? 'Scheduled holiday'})`
      : nowStatus.todayHours?.isOpen
        ? `${formatTime12h(nowStatus.todayHours.openTime)} – ${formatTime12h(nowStatus.todayHours.closeTime)}`
        : 'Closed today';

  useHomeScrollChoreography(
    rootRef,
    `${settings.cafeName}::${settings.tagline}::${settings.storyCopy}`,
  );

  return (
    <div ref={rootRef} className="relative">
      <PhotoCursorPill />

      <section
        data-surface="dark"
        data-anim-section="hero"
        className="relative overflow-hidden border-b border-aged-brass/25 bg-olive-nocturne text-parchment"
      >
        <div
          aria-hidden="true"
          data-anim-hero-glow
          className="pointer-events-none absolute -top-24 -left-20 h-[420px] w-[520px] rounded-full opacity-[0.08]"
          style={{
            background:
              'radial-gradient(circle at center, rgba(182, 154, 112, 0.95) 0%, rgba(182, 154, 112, 0) 72%)',
          }}
        />

        <div className="editorial-container relative z-10 py-12 md:py-20 lg:py-24">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:items-center lg:gap-14">
            <div className="min-w-0 md:col-span-5 lg:col-span-7">
              <div data-anim-hero-copy-top>
                <div data-anim-hero-eyebrow>
                  <Eyebrow tone="brass">Ranpur · Near IIIT Kota</Eyebrow>
                </div>

                <h1
                  key={settings.cafeName}
                  data-anim-hero-title
                  className="mt-5 pb-1 break-words font-display text-[42px] leading-[1.12] font-medium tracking-tight text-parchment sm:text-[58px] lg:text-[82px]"
                >
                  {settings.cafeName}
                </h1>

                <p
                  key={settings.tagline}
                  data-anim-hero-tagline
                  className="mt-5 pb-1 max-w-xl font-display text-2xl italic leading-[1.25] text-parchment/90 md:text-[30px]"
                >
                  {settings.tagline}
                </p>

                <p
                  data-anim-hero-body
                  className="mt-5 max-w-xl text-sm leading-relaxed text-parchment/80 md:text-base"
                >
                  {settings.storyCopy}
                </p>

                <div
                  data-anim-hero-ctas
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
              </div>

              <div data-anim-hero-meta>
                <div data-anim-hero-rule>
                  <EditorialRule tone="brass" className="my-8 opacity-35" />
                </div>

                <dl className="m-0 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <div data-anim-hero-meta-col>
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

                  <div data-anim-hero-meta-col>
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

            <div
              data-anim-hero-frame-parallax
              className="md:col-span-3 lg:col-span-5"
            >
              <EditorialImage
                photo={BRAND_MEDIA.heroExterior}
                tone="on-dark"
                loading="eager"
                fetchPriority="high"
                frameAttributes={{
                  'data-anim-hero-frame-clip': '',
                  'data-anim-photo-hover': '',
                  'data-cursor-label': 'View',
                }}
                imageWrapAttributes={{
                  'data-anim-hero-img-parallax': '',
                }}
                imgAttributes={{
                  'data-anim-hero-img-reveal': '',
                }}
                captionAttributes={{
                  'data-anim-hero-caption': '',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-story-heading"
        data-anim-section="space"
        className="relative overflow-x-clip bg-parchment py-16 md:py-24"
      >
        <div
          aria-hidden="true"
          data-anim-space-watermark
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none overflow-hidden whitespace-nowrap font-display text-[15vw] leading-none font-medium tracking-tight text-olive-nocturne/[0.035] lg:text-[13vw]"
        >
          01 · THE SPACE
        </div>

        <div className="editorial-container relative z-10">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:gap-12">
            <div className="md:col-span-3 lg:col-span-4">
              <div data-anim-space-eyebrow>
                <Eyebrow tone="oxblood">01 · The Space</Eyebrow>
              </div>
              <h2
                id="home-story-heading"
                data-anim-space-title
                className="mt-3 pb-1 font-display text-[32px] leading-[1.14] font-medium text-olive-nocturne md:text-[40px]"
              >
                A calm room built for lingering.
              </h2>

              <div data-anim-ink-container>
                <p className="mt-5 text-sm leading-relaxed text-charcoal-olive/90">
                  {renderInkWords(SPACE_PARAGRAPH_ONE)}
                </p>

                <p className="mt-4 text-sm leading-relaxed text-charcoal-olive/85">
                  {renderInkWords(SPACE_PARAGRAPH_TWO)}
                </p>
              </div>

              <div data-anim-space-cta className="mt-6">
                <MagneticHairlineButton showHairline hairlineTone="oxblood">
                  <LinkButton to="/about" variant="editorial">
                    <span>Read Our Story</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </MagneticHairlineButton>
              </div>
            </div>

            <div
              data-anim-space-photo-wrap
              className="relative md:col-span-5 lg:col-span-7 lg:col-start-6"
            >
              <div
                aria-hidden="true"
                data-anim-space-brass-frame
                className="pointer-events-none absolute -top-3 -right-3 bottom-10 left-4 hidden rounded-[2px] border border-aged-brass/45 md:block"
              />
              <EditorialImage
                photo={BRAND_MEDIA.diningRoom}
                tone="on-light"
                className="relative z-10"
                frameAttributes={{
                  'data-anim-space-photo-clip': '',
                  'data-anim-photo-hover': '',
                  'data-cursor-label': 'Explore',
                }}
                imgAttributes={{
                  'data-anim-space-photo-img': '',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-craft-heading"
        data-anim-section="craft"
        className="border-y border-olive-nocturne/15 bg-limestone/45 py-16 md:py-24"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div data-anim-craft-left className="md:col-span-4 lg:col-span-5">
              <EditorialImage
                photo={BRAND_MEDIA.latteTable}
                aspectRatio="4/5"
                tone="on-light"
                frameAttributes={{
                  'data-anim-photo-hover': '',
                  'data-cursor-label': 'View',
                }}
                imgAttributes={{
                  'data-anim-craft-img': '',
                }}
              />
            </div>

            <div
              data-anim-craft-right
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

              <dl data-anim-ledger className="mt-7 m-0 text-sm">
                <div>
                  <span
                    aria-hidden="true"
                    data-anim-ledger-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                  <div
                    data-anim-ledger-row
                    className="-mx-2 rounded-[2px] px-2 transition-colors"
                  >
                    <div
                      data-anim-ledger-row-content
                      className="flex items-baseline justify-between gap-4 py-3.5"
                    >
                      <dt
                        data-anim-ledger-label
                        className="font-medium text-olive-nocturne"
                      >
                        Counter Pickup
                      </dt>
                      <dd
                        data-anim-ledger-value
                        className="m-0 tabular-nums text-charcoal-olive"
                      >
                        {settings.pickupEnabled
                          ? `Prepared fresh in ~${String(settings.pickupLeadTimeMinutes)} mins`
                          : 'Check with counter'}
                      </dd>
                    </div>
                  </div>
                </div>

                <div>
                  <span
                    aria-hidden="true"
                    data-anim-ledger-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                  <div
                    data-anim-ledger-row
                    className="-mx-2 rounded-[2px] px-2 transition-colors"
                  >
                    <div
                      data-anim-ledger-row-content
                      className="flex items-baseline justify-between gap-4 py-3.5"
                    >
                      <dt
                        data-anim-ledger-label
                        className="font-medium text-olive-nocturne"
                      >
                        Dine-In Service
                      </dt>
                      <dd
                        data-anim-ledger-value
                        className="m-0 text-charcoal-olive"
                      >
                        {settings.dineInEnabled
                          ? 'Order from your table · Pay at counter'
                          : 'Currently unavailable'}
                      </dd>
                    </div>
                  </div>
                </div>

                <div>
                  <span
                    aria-hidden="true"
                    data-anim-ledger-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                  <div
                    data-anim-ledger-row
                    className="-mx-2 rounded-[2px] px-2 transition-colors"
                  >
                    <div
                      data-anim-ledger-row-content
                      className="flex items-baseline justify-between gap-4 py-3.5"
                    >
                      <dt
                        data-anim-ledger-label
                        className="font-medium text-olive-nocturne"
                      >
                        Table Reservations
                      </dt>
                      <dd
                        data-anim-ledger-value
                        className="m-0 tabular-nums text-charcoal-olive"
                      >
                        Up to {String(settings.maxPartySize)} guests ·{' '}
                        {String(settings.slotDurationMinutes)} min seating
                      </dd>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    data-anim-ledger-line
                    className="block h-px w-full bg-olive-nocturne/15"
                  />
                </div>
              </dl>

              <div data-anim-craft-ctas className="mt-7 flex flex-wrap gap-3">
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
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="home-next-heading"
        data-anim-section="band"
        className="overflow-x-clip bg-parchment"
      >
        <div
          aria-hidden="true"
          data-anim-band-rule
          className="h-px w-full bg-olive-nocturne/15"
        />

        <div className="editorial-container py-14 md:py-18">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <Eyebrow tone="oxblood">Table Seating &amp; Ordering</Eyebrow>
              <h2
                id="home-next-heading"
                data-anim-band-heading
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

            <div
              data-anim-band-cta
              className="flex flex-wrap gap-3 lg:col-span-4 lg:col-start-9 lg:justify-end"
            >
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
        </div>

        <div
          aria-hidden="true"
          data-anim-band-rule
          className="h-px w-full bg-olive-nocturne/15"
        />
      </section>

      <div data-home-featured-host>
        {featuredItems.length > 0 && (
          <section
            aria-labelledby="home-signature-heading"
            className="border-b border-olive-nocturne/15 bg-parchment py-16 md:py-22"
          >
            <div className="editorial-container">
              <div className="flex flex-col gap-4 border-b border-olive-nocturne/15 pb-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <Eyebrow tone="oxblood">03 · Signature Bar &amp; Bakehouse</Eyebrow>
                  <h2
                    id="home-signature-heading"
                    className="mt-2 font-display text-[32px] leading-[1.12] font-medium text-olive-nocturne md:text-[40px]"
                  >
                    Poured and baked fresh daily
                  </h2>
                </div>
                <LinkButton to="/menu" variant="editorial">
                  <span>View Full Menu</span>
                  <ArrowRightIcon />
                </LinkButton>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {featuredItems.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    onCustomize={openAddCustomizer}
                    onQuickAdd={handleQuickAdd}
                    justAdded={recentlyAddedItemId === item.id}
                  />
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Keep TestimonialsSection inside a stable host so GSAP ScrollTrigger pin-spacer never reparents a direct child of rootRef */}
      <div data-testimonials-pin-host>
        <TestimonialsSection />
      </div>

      <VisitCampusSection />
    </div>
  );
}
