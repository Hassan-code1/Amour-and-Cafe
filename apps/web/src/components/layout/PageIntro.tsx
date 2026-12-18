import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Eyebrow } from '../ui/Eyebrow';

export function PageIntro({
  eyebrow,
  title,
  lead,
  breadcrumbLabel,
  aside,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  breadcrumbLabel: string;
  aside?: ReactNode;
}) {
  return (
    <section className="border-b border-olive-nocturne/15 bg-parchment">
      <div className="editorial-container py-12 md:py-16 lg:py-20">
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-xs text-charcoal-olive/80">
            <li>
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center underline-offset-4 hover:text-olive-nocturne hover:underline"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true" className="text-olive-nocturne/40">
              /
            </li>
            <li aria-current="page" className="font-medium text-olive-nocturne">
              {breadcrumbLabel}
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-7">
            <Eyebrow tone="oxblood">{eyebrow}</Eyebrow>
            <h1 className="mt-3 break-words font-display text-[36px] leading-[1.06] font-medium tracking-tight text-olive-nocturne md:text-[54px]">
              {title}
            </h1>
            {lead && (
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-charcoal-olive md:text-lg">
                {lead}
              </p>
            )}
          </div>

          {aside && <div className="lg:col-span-4 lg:col-start-9">{aside}</div>}
        </div>
      </div>
    </section>
  );
}
