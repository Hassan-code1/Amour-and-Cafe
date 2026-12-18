import {
  DAY_OF_WEEK_LABELS,
  DISPLAY_WEEKDAY_ORDER,
  formatTime12h,
  getCafeNowStatus,
} from '@cafe/shared';
import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { ArrowRightIcon, ClockIcon } from '../../components/ui/Icons';
import { EditorialReveal } from '../../lib/motion';

export function OpeningHoursPage() {
  const { settings } = usePublicSettings();
  const nowStatus = getCafeNowStatus(settings);

  const hoursMap = new Map(
    settings.businessHours.map((entry) => [entry.dayOfWeek, entry]),
  );

  return (
    <>
      <PageIntro
        eyebrow="Weekly Schedule"
        title="Opening Hours"
        lead={`All service times are shown in the cafe's local timezone (${settings.timezone}).`}
        breadcrumbLabel="Opening Hours"
        aside={
          <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/55 p-5">
            <p className="m-0 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-oxblood">
              <ClockIcon />
              <span>Current Status</span>
            </p>
            <p className="mt-2 m-0 font-display text-2xl font-medium text-olive-nocturne">
              {nowStatus.isOpenNow ? 'Open for service' : 'Currently closed'}
            </p>
            <p className="mt-1 m-0 text-xs tabular-nums text-charcoal-olive/80">
              {DAY_OF_WEEK_LABELS[nowStatus.dayOfWeek]} · {nowStatus.dateString}
            </p>
          </div>
        }
      />

      <section aria-labelledby="weekly-schedule-heading" className="bg-parchment py-14 md:py-20">
        <EditorialReveal className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-olive-nocturne/20 pb-4">
                <h2
                  id="weekly-schedule-heading"
                  className="font-display text-[32px] font-medium text-olive-nocturne"
                >
                  Weekly Hours
                </h2>
                <span className="text-xs font-medium uppercase tracking-[0.14em] text-charcoal-olive/75">
                  {settings.timezone}
                </span>
              </div>

              <dl className="m-0 divide-y divide-olive-nocturne/15 border-b border-olive-nocturne/20">
                {DISPLAY_WEEKDAY_ORDER.map((dayOfWeek) => {
                  const entry = hoursMap.get(dayOfWeek);
                  const dayName = DAY_OF_WEEK_LABELS[dayOfWeek] ?? 'Day';
                  const isToday = dayOfWeek === nowStatus.dayOfWeek;

                  return (
                    <div
                      key={dayOfWeek}
                      className={`flex flex-wrap items-center justify-between gap-4 px-3 py-4 ${
                        isToday ? 'bg-limestone/60' : ''
                      }`}
                    >
                      <dt className="flex items-center gap-3 text-base font-medium text-olive-nocturne">
                        <span>{dayName}</span>
                        {isToday && (
                          <span className="rounded-[2px] bg-oxblood px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-parchment">
                            Today
                          </span>
                        )}
                      </dt>
                      <dd className="m-0 text-base font-medium tabular-nums text-charcoal-olive">
                        {entry?.isOpen
                          ? `${formatTime12h(entry.openTime)} – ${formatTime12h(entry.closeTime)}`
                          : 'Closed'}
                      </dd>
                    </div>
                  );
                })}
              </dl>

              {settings.isProvisional && (
                <p className="mt-5 border-l-2 border-olive-nocturne/30 pl-3 text-xs leading-relaxed text-charcoal-olive/80">
                  Hours above reflect current provisional schedule defaults in{' '}
                  {settings.timezone} until confirmed by the cafe owner.
                </p>
              )}
            </div>

            <div className="space-y-8 lg:col-span-4 lg:col-start-9">
              <div className="rounded-[2px] border border-olive-nocturne/15 bg-limestone/45 p-6">
                <Eyebrow tone="oxblood">Upcoming Closure Notices</Eyebrow>
                <h2 className="mt-2 font-display text-[26px] font-medium text-olive-nocturne">
                  Holidays &amp; Blackouts
                </h2>

                {settings.upcomingBlackouts.length === 0 ? (
                  <p className="mt-3 m-0 text-sm text-charcoal-olive/85">
                    No upcoming holiday closures or blackout dates are currently
                    scheduled.
                  </p>
                ) : (
                  <ul className="mt-4 m-0 list-none space-y-3 p-0 text-sm">
                    {settings.upcomingBlackouts.map((blackout) => (
                      <li
                        key={blackout.date}
                        className="border-t border-olive-nocturne/15 pt-3"
                      >
                        <p className="m-0 font-semibold tabular-nums text-olive-nocturne">
                          {blackout.date}
                        </p>
                        <p className="mt-1 m-0 text-charcoal-olive/90">
                          {blackout.reason ?? 'Scheduled closure'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-[2px] border border-olive-nocturne/15 bg-parchment p-6">
                <Eyebrow tone="oxblood">Service Timing Rules</Eyebrow>
                <dl className="mt-4 m-0 space-y-3 text-sm">
                  <div className="flex justify-between gap-4 border-b border-olive-nocturne/10 pb-2">
                    <dt className="text-charcoal-olive/80">Dine-in service</dt>
                    <dd className="m-0 font-medium text-olive-nocturne">
                      {settings.dineInEnabled ? 'Available' : 'Unavailable'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-olive-nocturne/10 pb-2">
                    <dt className="text-charcoal-olive/80">Counter pickup</dt>
                    <dd className="m-0 font-medium tabular-nums text-olive-nocturne">
                      {settings.pickupEnabled
                        ? `~${String(settings.pickupLeadTimeMinutes)} min lead`
                        : 'Unavailable'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-olive-nocturne/10 pb-2">
                    <dt className="text-charcoal-olive/80">
                      Table seating window
                    </dt>
                    <dd className="m-0 font-medium tabular-nums text-olive-nocturne">
                      {String(settings.slotDurationMinutes)} min
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-charcoal-olive/80">
                      Cancellation notice
                    </dt>
                    <dd className="m-0 font-medium tabular-nums text-olive-nocturne">
                      {String(settings.cancellationCutoffMinutes)} min prior
                    </dd>
                  </div>
                </dl>

                <div className="mt-6">
                  <LinkButton to="/location" variant="editorial">
                    <span>Directions &amp; Arrival</span>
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
