import { LinkButton } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { ArrowRightIcon } from '../../components/ui/Icons';

export function NotFoundPage() {
  return (
    <section className="bg-parchment py-20 md:py-28">
      <div className="editorial-container">
        <div className="max-w-xl">
          <Eyebrow tone="oxblood">404 · Not Found</Eyebrow>
          <h1 className="mt-3 font-display text-[40px] leading-tight font-medium text-olive-nocturne md:text-[54px]">
            This page could not be found.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-charcoal-olive/90">
            The link you followed may have moved or is not part of the Amour
            and Cafe website.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/" variant="primary">
              <span>Return Home</span>
              <ArrowRightIcon />
            </LinkButton>
            <LinkButton to="/menu" variant="secondary">
              <span>Browse Menu</span>
            </LinkButton>
            <LinkButton to="/contact" variant="editorial">
              <span>Contact &amp; Visit</span>
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}
