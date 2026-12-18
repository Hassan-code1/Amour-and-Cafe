import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { ReservationBookingForm } from '../../features/reservations/ReservationBookingForm';
import { EditorialReveal } from '../../lib/motion';

export function ReservePage() {
  const { settings } = usePublicSettings();

  return (
    <>
      <PageIntro
        eyebrow="Table Reservations"
        title="Reserve a Table"
        lead={`Save a seat at ${settings.cafeName} for coffee, study sessions, or catching up with friends. All seating times are shown in ${settings.timezone}.`}
        breadcrumbLabel="Reservations"
        aside={
          <aside className="border-l-2 border-olive-nocturne/30 py-1 pl-4 text-xs leading-relaxed text-charcoal-olive/90">
            <strong className="font-semibold text-olive-nocturne">
              Seating &amp; Arrival:
            </strong>{' '}
            Tables are held for {String(settings.slotDurationMinutes)} minutes
            with instant confirmation and online cancellation up to{' '}
            {String(settings.cancellationCutoffMinutes)} minutes before your
            slot.
          </aside>
        }
      />

      <section className="bg-parchment py-12 md:py-16">
        <EditorialReveal className="editorial-container">
          <ReservationBookingForm />
        </EditorialReveal>
      </section>
    </>
  );
}
