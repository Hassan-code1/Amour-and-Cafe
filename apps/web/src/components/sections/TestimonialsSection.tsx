import { Eyebrow } from '../ui/Eyebrow';

interface GuestVoice {
  index: string;
  quote: string;
  attribution: string;
  contextTag: string;
  orderNote: string;
}

const CAMPUS_VOICES: readonly GuestVoice[] = [
  {
    index: '01',
    quote:
      'The Burnt Honey & Sea Salt Cortado at the quiet morning window tables has become my ritual before 8:30 AM lab hours—calm, focused, and never rushed.',
    attribution: 'Rohan Kulkarni · 3rd Year B.Tech ECE, IIIT Kota',
    contextTag: '08:15 AM · Window Table',
    orderNote: 'Burnt Honey & Sea Salt Cortado',
  },
  {
    index: '02',
    quote:
      'Warm natural daylight, honest pastry laminated to a crisp flake, and an unhurried editorial atmosphere where a Truffle Mushroom & Aged Cheddar Croissant actually lingers.',
    attribution: 'Ananya Sharma · Design & Product Fellow, Kota',
    contextTag: '11:30 AM · Daylight Reading Corner',
    orderNote: 'Truffle Mushroom & Aged Cheddar Croissant',
  },
  {
    index: '03',
    quote:
      'A single-origin Chikmagalur pour-over served in genuine architectural calm—restrained acoustics and thoughtful service well clear of the campus rush.',
    attribution: 'Dr. Vikramaditya Rao · Visiting Faculty, Ranpur',
    contextTag: '04:00 PM · Quiet Study Bench',
    orderNote: 'Single-Origin Chikmagalur Pour-Over',
  },
  {
    index: '04',
    quote:
      'Sharing the Saffron Pistachio Tres Leches after studio reviews feels effortless—especially being able to book our evening study table online in seconds.',
    attribution: 'Meera & Kabir · IIIT Kota Final Year',
    contextTag: '07:30 PM · Evening Study Table',
    orderNote: 'Saffron Pistachio Tres Leches',
  },
];

export function TestimonialsSection() {
  return (
    <section
      aria-labelledby="home-testimonials-heading"
      data-surface="light"
      data-anim-section="voices"
      className="border-y border-[#D4CBBB] bg-limestone py-14 text-olive-nocturne md:py-20"
    >
      <div className="editorial-container">
        <div className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow tone="oxblood">03 · Voices from Campus &amp; Kota</Eyebrow>
            <h2
              id="home-testimonials-heading"
              className="mt-3 m-0 font-display text-[34px] leading-[1.08] font-medium text-olive-nocturne md:text-[46px]"
            >
              Notes from the morning counter and evening study tables.
            </h2>
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <p className="m-0 text-sm leading-relaxed text-charcoal-olive">
              Shared by students, fellows, and visiting faculty across IIIT
              Kota and Ranpur.
            </p>
          </div>
        </div>

        <div
          aria-hidden="true"
          data-anim-voices-rule
          className="h-px w-full bg-[#D4CBBB]"
        />

        <div
          aria-hidden="true"
          data-anim-voices-meta
          className="hidden items-center justify-between gap-6 py-4"
        >
          <div className="h-[2px] flex-1 bg-[#D4CBBB]">
            <div
              data-anim-voices-progress
              className="h-full w-full origin-left bg-oxblood"
            />
          </div>
          <p className="m-0 text-xs font-semibold tabular-nums tracking-[0.2em] text-olive-nocturne">
            <span data-anim-voices-counter>01</span>
            <span className="text-charcoal-olive/60"> — 04</span>
          </p>
        </div>

        <div data-anim-voices-viewport>
          <div
            data-anim-voices-track
            className="grid grid-cols-1 border-b border-[#D4CBBB] md:grid-cols-2"
          >
            {CAMPUS_VOICES.map((voice, idx) => {
              const isTopRow = idx < 2;
              const isLeftCol = idx % 2 === 0;
              return (
                <article
                  key={voice.index}
                  data-voice-card
                  className={`flex flex-col justify-between py-8 md:py-10 ${
                    isTopRow ? 'border-b border-[#D4CBBB]' : ''
                  } ${
                    isLeftCol
                      ? 'md:border-r md:border-[#D4CBBB] md:pr-10 lg:pr-14'
                      : 'md:pl-10 lg:pl-14'
                  } ${
                    !isTopRow && idx === 2
                      ? 'border-b border-[#D4CBBB] md:border-b-0'
                      : ''
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4">
                      <span
                        aria-hidden="true"
                        className="font-display text-3xl font-medium tabular-nums tracking-tight text-aged-brass md:text-4xl"
                      >
                        {voice.index}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tabular-nums tracking-[0.16em] text-charcoal-olive/75">
                        {voice.contextTag}
                      </span>
                    </div>

                    <blockquote className="mt-5 m-0">
                      <p className="m-0 font-display text-[24px] italic leading-[1.28] font-normal text-olive-nocturne md:text-[28px]">
                        &ldquo;{voice.quote}&rdquo;
                      </p>
                    </blockquote>
                  </div>

                  <div className="mt-7 border-t border-[#D4CBBB] pt-4">
                    <p className="m-0 text-sm font-semibold text-olive-nocturne">
                      {voice.attribution}
                    </p>
                    <p className="mt-1 m-0 text-xs font-medium tabular-nums tracking-[0.04em] text-oxblood">
                      Regular order · {voice.orderNote}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
