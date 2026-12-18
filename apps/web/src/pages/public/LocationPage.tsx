import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { AnchorButton, LinkButton } from '../../components/ui/Button';
import { EditorialImage } from '../../components/ui/EditorialImage';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PhoneIcon,
} from '../../components/ui/Icons';
import { BRAND_MEDIA } from '../../lib/brand-media';
import {
  EditorialReveal,
  MagneticHairlineButton,
  ParallaxFrame,
} from '../../lib/motion';

const GOOGLE_MAPS_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2555.863167491922!2d75.8329790254699!3d25.04980395861247!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x396f873f4fed661b%3A0x3120cfb5f427a045!2sIIIT%20Kota!5e0!3m2!1sen!2sin!4v1797515821668!5m2!1sen!2sin';

const ARRIVAL_NOTES = [
  {
    index: '01',
    title: 'Road Access from Kota City & Landmarks',
    detail:
      'Accessible from Kota city by road via the Kota–Jhalawar Road (NH-52) corridor to RIICO Industrial Area, Kuber Extension, Ranpur. Cabs, auto-rickshaws, and campus transit drop right at the IIIT Kota campus.',
  },
  {
    index: '02',
    title: 'Campus Parking & Two-Wheeler Access',
    detail:
      'On-site visitor car parking, dedicated two-wheeler bays, and student bicycle parking are available along the campus approach right outside the café courtyard.',
  },
  {
    index: '03',
    title: 'Step-Free Entrance & Patio Seating',
    detail:
      'A level paved stone forecourt leads straight through the double timber doors into the main dining room, with shaded outdoor umbrella tables alongside.',
  },
] as const;

export function LocationPage() {
  const { settings } = usePublicSettings();
  const normalizedTel = settings.phone.replace(/\s+/g, '');

  return (
    <>
      <PageIntro
        eyebrow="IIIT Kota Campus · Ranpur"
        title="Location &amp; Directions"
        lead={`Visit ${settings.cafeName} at the IIIT Kota campus in Ranpur, Kota—easy road access from Kota city with campus parking right outside.`}
        breadcrumbLabel="Location"
      />

      <section
        aria-labelledby="location-address-heading"
        className="bg-parchment py-14 md:py-20"
      >
        <div className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <EditorialReveal className="min-w-0 lg:col-span-5">
              <Eyebrow tone="oxblood">Campus Address</Eyebrow>
              <h2
                id="location-address-heading"
                className="mt-3 break-words font-display text-[32px] font-medium text-olive-nocturne md:text-[40px]"
              >
                {settings.cafeName}
              </h2>

              <address className="mt-5 flex items-start gap-3 not-italic text-base leading-relaxed text-charcoal-olive">
                <MapPinIcon className="mt-1 h-5 w-5 shrink-0 text-oxblood" />
                <span className="break-words">{settings.address}</span>
              </address>

              <p className="mt-4 flex items-center gap-3 text-sm text-charcoal-olive">
                <PhoneIcon className="h-4 w-4 shrink-0 text-oxblood" />
                <a
                  href={`tel:${normalizedTel}`}
                  className="inline-flex min-h-[44px] items-center font-medium text-olive-nocturne underline-offset-4 hover:underline"
                >
                  {settings.phone}
                </a>
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                {settings.mapUrl && (
                  <MagneticHairlineButton>
                    <AnchorButton
                      href={settings.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="primary"
                    >
                      <span>Open in Maps</span>
                      <ExternalLinkIcon />
                    </AnchorButton>
                  </MagneticHairlineButton>
                )}

                <MagneticHairlineButton>
                  <LinkButton to="/reserve" variant="secondary">
                    <span>Reserve a Table</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </MagneticHairlineButton>

                <MagneticHairlineButton showHairline hairlineTone="oxblood">
                  <LinkButton to="/contact" variant="editorial">
                    <span>Contact Desk</span>
                  </LinkButton>
                </MagneticHairlineButton>
              </div>
            </EditorialReveal>

            <EditorialReveal delay={0.08} className="lg:col-span-6 lg:col-start-7">
              <ParallaxFrame distance={14}>
                <EditorialImage
                  photo={BRAND_MEDIA.storefrontEntrance}
                  tone="on-light"
                />
              </ParallaxFrame>
            </EditorialReveal>
          </div>

          <EditorialReveal className="mt-16 border-t border-olive-nocturne/15 pt-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-5">
                <Eyebrow tone="oxblood">Interactive Map</Eyebrow>
                <h2 className="mt-3 font-display text-[32px] font-medium text-olive-nocturne">
                  IIIT Kota Campus Pin
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-charcoal-olive/90">
                  Located in RIICO Industrial Area, Kuber Extension, Ranpur,
                  Kota—accessible via road from Kota city with campus parking
                  available on arrival.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-[2px] border border-olive-nocturne/20 bg-limestone/45">
                  <iframe
                    title="Amour and Cafe at IIIT Kota Campus on Google Maps"
                    src={GOOGLE_MAPS_EMBED_URL}
                    className="block h-[320px] w-full border-0 md:h-[400px]"
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              </div>
            </div>
          </EditorialReveal>

          <EditorialReveal className="mt-16 border-t border-olive-nocturne/15 pt-12">
            <Eyebrow tone="oxblood">Arrival Notes</Eyebrow>
            <h2 className="mt-3 font-display text-[32px] font-medium text-olive-nocturne">
              Getting Here
            </h2>

            <ol className="mt-8 m-0 list-none divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15 p-0">
              {ARRIVAL_NOTES.map((item) => (
                <li
                  key={item.index}
                  className="grid grid-cols-1 gap-4 py-6 md:grid-cols-12 md:items-baseline"
                >
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-oxblood md:col-span-2">
                    {item.index}
                  </span>
                  <h3 className="m-0 font-display text-2xl font-medium text-olive-nocturne md:col-span-4">
                    {item.title}
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-charcoal-olive/90 md:col-span-6">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ol>
          </EditorialReveal>
        </div>
      </section>
    </>
  );
}
