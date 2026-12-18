export type PhotoAspect = '3/4' | '4/5' | '16/10' | '1/1';

const ASPECT_CLASSES: Record<PhotoAspect, string> = {
  '3/4': 'aspect-[3/4]',
  '4/5': 'aspect-[4/5]',
  '16/10': 'aspect-[16/10]',
  '1/1': 'aspect-square',
};

export interface PhotoPlaceholderProps {
  slotNumber: string;
  subject: string;
  aspectRatio?: PhotoAspect;
  recommendedDimensions: string;
  tone?: 'on-dark' | 'on-light';
  caption?: string;
  /**
   * Supply a verified client-approved photograph URL when available.
   * Decorative or unverified stock imagery must never be passed here.
   */
  src?: string | null;
  alt?: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
}

export function PhotoPlaceholder({
  slotNumber,
  subject,
  aspectRatio = '4/5',
  recommendedDimensions,
  tone = 'on-light',
  caption,
  src,
  alt = '',
  width,
  height,
  loading = 'lazy',
}: PhotoPlaceholderProps) {
  const isDark = tone === 'on-dark';

  if (src) {
    return (
      <figure className="m-0">
        <div
          className={`overflow-hidden rounded-[2px] border ${
            isDark ? 'border-aged-brass/35' : 'border-olive-nocturne/20'
          } ${ASPECT_CLASSES[aspectRatio]}`}
        >
          <img
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading={loading}
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>
        {caption && (
          <figcaption
            className={`mt-3 text-xs leading-relaxed ${
              isDark ? 'text-parchment/75' : 'text-charcoal-olive/80'
            }`}
          >
            {caption}
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    <figure className="m-0">
      <div
        role="img"
        aria-label={`[PLACEHOLDER] ${subject} photograph pending client supply`}
        className={`relative flex flex-col justify-between overflow-hidden rounded-[2px] border p-5 md:p-6 ${
          ASPECT_CLASSES[aspectRatio]
        } ${
          isDark
            ? 'border-aged-brass/45 bg-olive-nocturne text-parchment'
            : 'border-olive-nocturne/20 bg-limestone/60 text-olive-nocturne'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <span
            className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${
              isDark ? 'text-aged-brass' : 'text-oxblood'
            }`}
          >
            Plate {slotNumber} · [PLACEHOLDER]
          </span>
          <span
            className={`text-[11px] font-medium tracking-wider ${
              isDark ? 'text-parchment/70' : 'text-charcoal-olive/75'
            }`}
          >
            {recommendedDimensions}
          </span>
        </div>

        <div
          aria-hidden="true"
          className={`my-auto border-y py-6 ${
            isDark ? 'border-aged-brass/25' : 'border-olive-nocturne/15'
          }`}
        >
          <p className="font-display text-2xl font-normal italic leading-snug md:text-[28px]">
            {subject}
          </p>
          <p
            className={`mt-2 text-xs leading-relaxed ${
              isDark ? 'text-parchment/75' : 'text-charcoal-olive/80'
            }`}
          >
            Client-supplied photography frame. No stock or synthetic imagery used.
          </p>
        </div>

        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em]">
          <span className={isDark ? 'text-parchment/65' : 'text-charcoal-olive/70'}>
            Aspect {aspectRatio.replace('/', ':')}
          </span>
          <span className={isDark ? 'text-aged-brass' : 'text-olive-nocturne/80'}>
            Awaiting Asset
          </span>
        </div>
      </div>

      {caption && (
        <figcaption
          className={`mt-3 text-xs leading-relaxed ${
            isDark ? 'text-parchment/75' : 'text-charcoal-olive/80'
          }`}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
