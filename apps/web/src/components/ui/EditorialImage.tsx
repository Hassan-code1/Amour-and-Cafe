import type { BrandAspect, BrandPhoto } from '../../lib/brand-media';

const ASPECT_CLASSES: Record<BrandAspect, string> = {
  '3/4': 'aspect-[3/4]',
  '4/5': 'aspect-[4/5]',
  '16/10': 'aspect-[16/10]',
  '1/1': 'aspect-square',
};

export interface EditorialImageProps {
  photo: BrandPhoto;
  aspectRatio?: BrandAspect;
  tone?: 'on-dark' | 'on-light';
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  showCaption?: boolean;
  captionOverride?: string;
  className?: string;
}

export function EditorialImage({
  photo,
  aspectRatio,
  tone = 'on-light',
  loading = 'lazy',
  fetchPriority = 'auto',
  showCaption = true,
  captionOverride,
  className = '',
}: EditorialImageProps) {
  const isDark = tone === 'on-dark';
  const resolvedAspect = aspectRatio ?? photo.aspectRatio;
  const resolvedCaption = captionOverride ?? photo.caption;

  return (
    <figure className={`m-0 ${className}`}>
      <div
        className={`overflow-hidden rounded-[2px] border ${
          isDark
            ? 'border-aged-brass/35 bg-olive-nocturne'
            : 'border-olive-nocturne/20 bg-limestone/45'
        } ${ASPECT_CLASSES[resolvedAspect]}`}
      >
        <img
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          loading={loading}
          decoding="async"
          fetchPriority={fetchPriority}
          style={
            photo.objectPosition
              ? { objectPosition: photo.objectPosition }
              : undefined
          }
          className="h-full w-full object-cover"
        />
      </div>
      {showCaption && resolvedCaption && (
        <figcaption
          className={`mt-3 text-xs leading-relaxed ${
            isDark ? 'text-parchment/75' : 'text-charcoal-olive/80'
          }`}
        >
          {resolvedCaption}
        </figcaption>
      )}
    </figure>
  );
}
