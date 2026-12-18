import {
  DAY_OF_WEEK_LABELS,
  formatTime12h,
  getCafeNowStatus,
} from '@cafe/shared';
import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { AnchorButton, LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
} from '../../components/ui/Icons';
import { EditorialReveal } from '../../lib/motion';

export function ContactPage() {
  const { settings } = usePublicSettings();
  const nowStatus = getCafeNowStatus(settings);
  const todayLabel = DAY_OF_WEEK_LABELS[nowStatus.dayOfWeek] ?? 'Today';

  const todayHours =
    nowStatus.todayBlackout?.ordersBlocked &&
    nowStatus.todayBlackout.reservationsBlocked
      ? `Closed today (${nowStatus.todayBlackout.reason ?? 'Scheduled closure'})`
      : nowStatus.todayHours?.isOpen
        ? `${formatTime12h(nowStatus.todayHours.openTime)} – ${formatTime12h(nowStatus.todayHours.closeTime)}`
        : 'Closed today';

  return (
    <>
      <PageIntro
        eyebrow="Hospitality Desk"
        title="Contact &amp; Visit"
        lead={`Reach ${settings.cafeName} directly for seating inquiries, counter pickup questions, or accessibility assistance near IIIT Kota.`}
        breadcrumbLabel="Contact & Visit"
      />

      <section
        aria-labelledby="contact-channels-heading"
        className="bg-parchment py-14 md:py-20"
      >
        <EditorialReveal className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Eyebrow tone="oxblood">Direct Channels</Eyebrow>
              <h2
                id="contact-channels-heading"
                className="mt-3 font-display text-[32px] font-medium text-olive-nocturne md:text-[40px]"
              >
                Speak with the floor team
              </h2>

              {settings.isProvisional && (
                <p className="mt-4 border-l-2 border-olive-nocturne/30 pl-3 text-xs leading-relaxed text-charcoal-olive/80">
                  Direct telephone, email, and street plot details below remain
                  provisional until confirmed by the cafe owner.
                </p>
              )}

              <dl className="mt-8 m-0 divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15">
                <div className="py-5">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-oxblood">
                    <PhoneIcon />
                    <span>Telephone</span>
                  </dt>
                  <dd className="mt-2 m-0">
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                      className="inline-flex min-h-[44px] items-center font-display text-2xl font-medium tabular-nums text-olive-nocturne underline-offset-4 hover:underline"
                    >
                      {settings.phone}
                    </a>
                  </dd>
                </div>

                <div className="py-5">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-oxblood">
                    <MailIcon />
                    <span>Email</span>
                  </dt>
                  <dd className="mt-2 m-0">
                    <a
                      href={`mailto:${settings.email}`}
                      className="inline-flex min-h-[44px] items-center break-all font-display text-2xl font-medium text-olive-nocturne underline-offset-4 hover:underline"
                    >
                      {settings.email}
                    </a>
                  </dd>
                </div>

                <div className="py-5">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-oxblood">
                    <MapPinIcon />
                    <span>Address</span>
                  </dt>
                  <dd className="mt-2 m-0 break-words text-base leading-relaxed text-charcoal-olive">
                    {settings.address}
                  </dd>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <LinkButton to="/location" variant="secondary">
                      <span>Directions &amp; Arrival</span>
                      <ArrowRightIcon />
                    </LinkButton>
                    {settings.mapUrl && (
                      <AnchorButton
                        href={settings.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="editorial"
                      >
                        <span>Open Map</span>
                        <ExternalLinkIcon />
                      </AnchorButton>
                    )}
                  </div>
                </div>
              </dl>
            </div>

            <div className="space-y-6 lg:col-span-5 lg:col-start-8">
              <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/55 p-6 md:p-8">
                <Eyebrow tone="oxblood">Today at the Café</Eyebrow>
                <h2 className="mt-2 font-display text-[28px] font-medium text-olive-nocturne">
                  {todayLabel} Hours
                </h2>
                <p className="mt-2 m-0 text-base font-semibold tabular-nums text-charcoal-olive">
                  {nowStatus.isOpenNow ? 'Open now' : 'Currently closed'} ·{' '}
                  {todayHours}
                </p>
                <p className="mt-1 m-0 text-xs text-charcoal-olive/80">
                  Local time ({settings.timezone})
                </p>

                <div className="mt-5 border-t border-olive-nocturne/15 pt-5 text-sm text-charcoal-olive/90">
                  <p className="m-0">
                    For tables larger than {String(settings.maxPartySize)} guests
                    or group study meetups, please reach out by phone or email.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <LinkButton to="/hours" variant="primary">
                    <span>See Full Weekly Hours</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </div>
              </div>

              <div className="rounded-[2px] border border-olive-nocturne/20 bg-parchment p-6 md:p-8">
                <Eyebrow tone="oxblood">Ordering &amp; Seating</Eyebrow>
                <h2 className="mt-2 font-display text-[26px] font-medium text-olive-nocturne">
                  Plan ahead or order at the table
                </h2>
                <p className="mt-2 m-0 text-sm leading-relaxed tabular-nums text-charcoal-olive/90">
                  Browse the live menu for counter pickup (~
                  {String(settings.pickupLeadTimeMinutes)} min prep) or reserve a
                  table online with instant confirmation.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <LinkButton to="/menu" variant="secondary">
                    <span>Browse Menu</span>
                  </LinkButton>
                  <LinkButton to="/reserve" variant="editorial">
                    <span>Reserve a Table</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </div>
              </div>
            </div>
          </div>
        </EditorialReveal>
      </section>
    </>
  );
}
