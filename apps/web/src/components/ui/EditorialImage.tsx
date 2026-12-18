import type { BrandAspect, BrandPhoto } from '../../lib/brand-media';

const ASPECT_CLASSES: Record<BrandAspect, string> = {
  '3/4': 'aspect-[3/4]',
  '4/5': 'aspect-[4/5]',
  '16/10': 'aspect-[16/10]',
  '1/1': 'aspect-square',
};

export type DataAttributeMap = Partial<Record<`data-${string}`, string>>;

export interface EditorialImageProps {
  photo: BrandPhoto;
  aspectRatio?: BrandAspect;
  tone?: 'on-dark' | 'on-light';
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  showCaption?: boolean;
  captionOverride?: string;
  className?: string;
  frameAttributes?: DataAttributeMap;
  imageWrapAttributes?: DataAttributeMap;
  imgAttributes?: DataAttributeMap;
  captionAttributes?: DataAttributeMap;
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
  frameAttributes,
  imageWrapAttributes,
  imgAttributes,
  captionAttributes,
}: EditorialImageProps) {
  const isDark = tone === 'on-dark';
  const resolvedAspect = aspectRatio ?? photo.aspectRatio;
  const resolvedCaption = captionOverride ?? photo.caption;

  return (
    <figure className={`m-0 ${className}`}>
      <div
        {...frameAttributes}
        className={`overflow-hidden rounded-[2px] border ${
          isDark
            ? 'border-aged-brass/35 bg-olive-nocturne'
            : 'border-olive-nocturne/20 bg-limestone/45'
        } ${ASPECT_CLASSES[resolvedAspect]}`}
      >
        <div {...imageWrapAttributes} className="h-full w-full">
          <img
            {...imgAttributes}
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
      </div>
      {showCaption && resolvedCaption && (
        <figcaption
          {...captionAttributes}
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
