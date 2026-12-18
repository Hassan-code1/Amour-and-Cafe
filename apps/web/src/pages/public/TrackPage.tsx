import { useSearchParams } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { ArrowRightIcon, PhoneIcon } from '../../components/ui/Icons';
import { TrackBookingPanel } from '../../features/track/TrackOrderDrawer';
import { EditorialReveal } from '../../lib/motion';

export function TrackPage() {
  const [searchParams] = useSearchParams();
  const initialCode = searchParams.get('code')?.trim().toUpperCase() ?? '';
  const { settings } = usePublicSettings();

  return (
    <>
      <PageIntro
        eyebrow={`${settings.cafeName} · Guest Self-Service`}
        title="Track or Cancel a Booking"
        lead="Check live kitchen progress for counter pickup and dine-in orders, review table reservations, or cancel eligible bookings using your code and mobile number."
        breadcrumbLabel="Track / Cancel"
        aside={
          <aside className="border-l-2 border-aged-brass/70 py-1 pl-4 text-xs leading-relaxed text-charcoal-olive/90">
            <strong className="font-semibold text-olive-nocturne">
              Need direct assistance?
            </strong>{' '}
            Once kitchen preparation begins or past the reservation cutoff, call
            our counter at{' '}
            <a
              href={`tel:${settings.phone.replace(/\s+/g, '')}`}
              className="font-semibold text-oxblood underline-offset-4 hover:underline"
            >
              {settings.phone}
            </a>
            .
          </aside>
        }
      />

      <section className="bg-parchment py-12 md:py-16">
        <EditorialReveal className="editorial-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <TrackBookingPanel initialCode={initialCode} />
            </div>

            <aside className="space-y-6 lg:col-span-4">
              <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/45 p-6">
                <Eyebrow tone="oxblood">Cancellation Rules</Eyebrow>
                <h2 className="mt-2 font-display text-2xl font-medium text-olive-nocturne">
                  When can I cancel online?
                </h2>

                <dl className="mt-4 m-0 divide-y divide-olive-nocturne/15 border-y border-olive-nocturne/15 text-xs">
                  <div className="py-3">
                    <dt className="font-semibold uppercase tracking-[0.12em] text-olive-nocturne">
                      Cafe Orders (ORD-...)
                    </dt>
                    <dd className="mt-1 m-0 leading-relaxed text-charcoal-olive">
                      Eligible for instant self-cancellation while status is{' '}
                      <strong>Order Placed</strong> or <strong>Accepted</strong>
                      . Once preparation starts, online cancellation closes.
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="font-semibold uppercase tracking-[0.12em] text-olive-nocturne">
                      Table Reservations (RES-...)
                    </dt>
                    <dd className="mt-1 m-0 leading-relaxed text-charcoal-olive">
                      Confirmed bookings can be cancelled online up to{' '}
                      <strong className="tabular-nums">
                        {String(settings.cancellationCutoffMinutes)} minutes
                      </strong>{' '}
                      before your seating time to release seats immediately.
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 space-y-2 text-xs text-charcoal-olive">
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-olive-nocturne underline-offset-4 hover:text-oxblood hover:underline"
                  >
                    <PhoneIcon className="h-4 w-4 text-oxblood" />
                    <span>{settings.phone}</span>
                  </a>
                </div>

                <div className="mt-4 flex flex-col gap-2.5">
                  <LinkButton to="/menu" variant="secondary">
                    <span>Browse Menu</span>
                    <ArrowRightIcon />
                  </LinkButton>
                  <LinkButton to="/reserve" variant="editorial">
                    <span>Reserve a Table</span>
                    <ArrowRightIcon />
                  </LinkButton>
                </div>
              </div>
            </aside>
          </div>
        </EditorialReveal>
      </section>
    </>
  );
}
