import { usePublicSettings } from '../../app/public-settings-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { EditorialReveal } from '../../lib/motion';

export function PoliciesPage() {
  const { settings } = usePublicSettings();

  const sections = [
    {
      id: 'privacy',
      eyebrow: '01 · Data & Privacy',
      title: 'Privacy Notice',
      body: [
        `${settings.cafeName} collects only the minimum guest details needed to prepare your counter pickup or dine-in order and hold your reserved table—your name, mobile number, and any preparation or seating notes you choose to share.`,
        'Customer accounts, third-party advertising pixels, and marketing trackers are not used. Public order and reservation tracking pages never expose your mobile number or internal kitchen notes.',
      ],
    },
    {
      id: 'reservations',
      eyebrow: '02 · Seating & Cancellations',
      title: 'Reservation & Cancellation Policy',
      body: [
        `Online reservations support up to ${String(settings.maxPartySize)} guests per booking, accepted up to ${String(settings.bookingAdvanceDays)} days in advance with at least ${String(settings.minBookingNoticeMinutes)} minutes notice and a standard ${String(settings.slotDurationMinutes)}-minute seating window.`,
        `Self-service cancellations via your reservation tracking link are open up to ${String(settings.cancellationCutoffMinutes)} minutes before your seating time. We hold reserved tables for 15 minutes past the slot start; for larger campus study groups or late arrivals, please call ${settings.phone}.`,
      ],
    },
    {
      id: 'payments',
      eyebrow: '03 · Counter Settlement',
      title: 'Payment & Refund Policy',
      body: [
        'All dine-in and counter pickup orders placed online are settled directly at the café counter via cash or UPI when collecting your order or concluding your table visit.',
        'If an item becomes unavailable before preparation begins, our counter staff will notify you promptly to substitute or adjust your bill before payment.',
      ],
    },
    {
      id: 'allergens',
      eyebrow: '04 · Kitchen Disclosures',
      title: 'Allergen & Dietary Information',
      body: [
        'Menu items list primary allergens such as dairy, gluten, or tree nuts based on our recipes. All drinks and bakes are prepared in a shared espresso bar and kitchen environment where cross-contact is possible.',
        'Guests with severe food allergies are encouraged to mention them in preparation notes and confirm directly with counter staff before ordering.',
      ],
    },
    {
      id: 'legal',
      eyebrow: '05 · Café Contact',
      title: 'Business & Contact Details',
      body: [
        `${settings.cafeName} operates at ${settings.address}.`,
        `For guest inquiries, group bookings, or feedback, call ${settings.phone} or write to ${settings.email}.`,
      ],
    },
  ] as const;

  return (
    <>
      <PageIntro
        eyebrow="House Terms &amp; Governance"
        title="Policies &amp; House Terms"
        lead={`Clear guest privacy, table booking, counter settlement, and kitchen allergen terms for ${settings.cafeName}.`}
        breadcrumbLabel="Policies"
      />

      <section className="bg-parchment py-14 md:py-20">
        <EditorialReveal className="editorial-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <aside className="lg:col-span-3">
              <nav
                aria-label="Policy sections"
                className="rounded-[2px] border border-olive-nocturne/15 bg-limestone/45 p-5"
              >
                <Eyebrow tone="oxblood">On This Page</Eyebrow>
                <ul className="mt-3 m-0 list-none space-y-1 p-0 text-sm">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="inline-flex min-h-[44px] items-center text-charcoal-olive underline-offset-4 hover:text-olive-nocturne hover:underline"
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>

            <div className="space-y-12 lg:col-span-8 lg:col-start-5">
              {sections.map((section) => (
                <article
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-10 border-t border-olive-nocturne/15 pt-8 first:border-t-0 first:pt-0"
                >
                  <Eyebrow tone="oxblood">{section.eyebrow}</Eyebrow>
                  <h2 className="mt-2 font-display text-[30px] font-medium text-olive-nocturne">
                    {section.title}
                  </h2>
                  <div className="mt-4 space-y-3 text-sm leading-relaxed text-charcoal-olive md:text-base">
                    {section.body.map((paragraph, idx) => (
                      <p key={idx} className="m-0">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </EditorialReveal>
      </section>
    </>
  );
}
