import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { LinkButton } from '../../components/ui/Button';
import { EditorialImage } from '../../components/ui/EditorialImage';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { ArrowRightIcon } from '../../components/ui/Icons';
import { BRAND_MEDIA } from '../../lib/brand-media';
import {
  EditorialReveal,
  MagneticHairlineButton,
  ParallaxFrame,
} from '../../lib/motion';

export function AboutPage() {
  const { settings } = usePublicSettings();

  return (
    <>
      <PageIntro
        eyebrow="Our Story &amp; Ethos"
        title={`About ${settings.cafeName}`}
        lead={settings.tagline}
        breadcrumbLabel="About"
        aside={
          <aside className="border-l-2 border-olive-nocturne/30 py-1 pl-4 text-xs leading-relaxed text-charcoal-olive/90">
            <strong className="font-semibold text-olive-nocturne">
              Neighbourhood Table:
            </strong>{' '}
            Located near IIIT Kota in Ranpur—open for morning espresso, daytime
            study tables, and relaxed evening catch-ups.
          </aside>
        }
      />

      <section
        aria-labelledby="about-narrative"
        className="bg-parchment py-14 md:py-20"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <EditorialReveal className="space-y-10 lg:col-span-6">
              <div>
                <Eyebrow tone="oxblood">01 · The Café</Eyebrow>
                <h2
                  id="about-narrative"
                  className="mt-3 font-display text-[32px] leading-tight font-medium text-olive-nocturne md:text-[40px]"
                >
                  A place to slow down between busy hours
                </h2>
                <p className="mt-4 text-base leading-relaxed text-charcoal-olive md:text-lg">
                  {settings.storyCopy}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-charcoal-olive/90 md:text-base">
                  Amour and Cafe was designed to feel welcoming from the first
                  step through the timber doors—neither formal nor hurried. Tall
                  olive-framed windows bring Ranpur daylight across communal
                  walnut tables and deep oxblood banquettes, giving students,
                  faculty, and neighbours room to read, work, or simply talk over
                  good coffee.
                </p>
              </div>

              <div className="border-t border-olive-nocturne/15 pt-8">
                <Eyebrow tone="oxblood">02 · Coffee Bar</Eyebrow>
                <h3 className="mt-3 font-display text-[24px] font-medium text-olive-nocturne md:text-[28px]">
                  Espresso, Filter &amp; Cold Steep
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-charcoal-olive/90 md:text-base">
                  Behind the limestone counter, drinks are prepared to order—from
                  textured milk lattes in stoneware to clean hand-brewed filter
                  pours and slow-steeped cold brews built for warm Kota
                  afternoons.
                </p>
              </div>

              <div className="border-t border-olive-nocturne/15 pt-8">
                <Eyebrow tone="oxblood">03 · Kitchen &amp; Table</Eyebrow>
                <h3 className="mt-3 font-display text-[24px] font-medium text-olive-nocturne md:text-[28px]">
                  Warm Bakes &amp; Transparent Care
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-charcoal-olive/90 md:text-base">
                  We pair our coffee bar with crisp laminated bakes and
                  comforting daytime plates. Dietary tags and allergen notes are
                  listed clearly on each menu item, and our counter team is
                  always glad to double-check ingredients before preparing your
                  order.
                </p>
              </div>
            </EditorialReveal>

            <EditorialReveal
              delay={0.08}
              className="space-y-8 lg:col-span-5 lg:col-start-8"
            >
              <ParallaxFrame distance={14}>
                <EditorialImage
                  photo={BRAND_MEDIA.communityTable}
                  tone="on-light"
                />
              </ParallaxFrame>

              <ParallaxFrame distance={16}>
                <EditorialImage
                  photo={BRAND_MEDIA.baristaCounter}
                  tone="on-light"
                />
              </ParallaxFrame>
            </EditorialReveal>
          </div>
        </div>
      </section>

      <section className="border-t border-olive-nocturne/15 bg-limestone/45 py-14 md:py-16">
        <EditorialReveal className="editorial-container flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <Eyebrow tone="oxblood">Visit Us</Eyebrow>
            <h2 className="mt-2 font-display text-[28px] font-medium text-olive-nocturne md:text-[32px]">
              Stop by for a cup or save a table
            </h2>
            <p className="mt-2 max-w-xl text-sm text-charcoal-olive/85">
              Check today&apos;s hours and directions near IIIT Kota, or browse
              the menu to order ahead for counter pickup.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <MagneticHairlineButton>
              <LinkButton to="/menu" variant="primary">
                <span>Browse Menu</span>
                <ArrowRightIcon />
              </LinkButton>
            </MagneticHairlineButton>
            <MagneticHairlineButton>
              <LinkButton to="/reserve" variant="secondary">
                <span>Reserve a Table</span>
              </LinkButton>
            </MagneticHairlineButton>
            <MagneticHairlineButton showHairline hairlineTone="oxblood">
              <LinkButton to="/location" variant="editorial">
                <span>Location &amp; Directions</span>
              </LinkButton>
            </MagneticHairlineButton>
          </div>
        </EditorialReveal>
      </section>
    </>
  );
}
