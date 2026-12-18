import {
  formatDietaryTagLabel,
  formatPaiseToInr,
  type MenuItemDto,
} from '@cafe/shared';
import { Button } from '../../components/ui/Button';
import { PlusIcon } from '../../components/ui/Icons';
import { resolveMenuItemMedia } from '../../lib/brand-media';

export interface MenuItemCardProps {
  item: MenuItemDto;
  onCustomize: (item: MenuItemDto, triggerElement: HTMLElement) => void;
  onQuickAdd: (item: MenuItemDto) => void;
  justAdded?: boolean;
}

export function MenuItemCard({
  item,
  onCustomize,
  onQuickAdd,
  justAdded = false,
}: MenuItemCardProps) {
  const hasOptionGroups = item.optionGroups.length > 0;
  const isSoldOut = !item.isAvailable;
  const media = resolveMenuItemMedia(item);

  return (
    <article
      data-menu-card
      className={`group flex h-full flex-col justify-between rounded-[2px] border transition-colors ${
        isSoldOut
          ? 'border-olive-nocturne/15 bg-limestone/30'
          : 'border-olive-nocturne/20 bg-parchment hover:border-olive-nocturne/45'
      }`}
    >
      <div>
        {media ? (
          <div className="relative aspect-[16/10] overflow-hidden border-b border-olive-nocturne/15 bg-limestone/45">
            <img
              src={media.src}
              alt={media.alt}
              width={media.width}
              height={media.height}
              loading="lazy"
              decoding="async"
              style={
                media.objectPosition
                  ? { objectPosition: media.objectPosition }
                  : undefined
              }
              className={`h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                isSoldOut
                  ? 'opacity-60 grayscale-[35%]'
                  : 'group-hover:scale-[1.03] motion-reduce:group-hover:scale-100'
              }`}
            />

            {isSoldOut && (
              <div className="absolute top-3 left-3 rounded-[2px] border border-oxblood bg-oxblood px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-parchment">
                Out of Stock
              </div>
            )}

            {!isSoldOut && item.isFeatured && (
              <div className="absolute top-3 left-3 rounded-[2px] border border-aged-brass/60 bg-olive-nocturne px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-parchment">
                House Pick
              </div>
            )}
          </div>
        ) : (
          (isSoldOut || item.isFeatured) && (
            <div className="flex items-center justify-between border-b border-olive-nocturne/12 bg-limestone/35 px-5 py-2.5">
              {isSoldOut ? (
                <span className="rounded-[2px] border border-oxblood bg-oxblood px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-parchment">
                  Out of Stock
                </span>
              ) : (
                <span className="rounded-[2px] border border-aged-brass/60 bg-olive-nocturne px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-parchment">
                  House Pick
                </span>
              )}
              {item.prepTimeMinutes !== null && (
                <span className="text-[11px] font-medium tabular-nums text-charcoal-olive/75">
                  ~{String(item.prepTimeMinutes)} min prep
                </span>
              )}
            </div>
          )
        )}

        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-oxblood">
                {item.categoryName}
              </p>
              <h3 className="mt-1.5 font-display text-[24px] leading-snug font-medium text-olive-nocturne">
                {item.name}
              </h3>
            </div>

            <div className="shrink-0 text-right">
              <p className="m-0 text-base font-semibold tabular-nums text-olive-nocturne">
                {formatPaiseToInr(item.basePricePaise)}
              </p>
              {hasOptionGroups && (
                <p className="mt-0.5 m-0 text-[11px] text-charcoal-olive/75">
                  Customizable
                </p>
              )}
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-charcoal-olive/90">
            {item.description}
          </p>

          {(item.dietaryTags.length > 0 ||
            item.allergens.length > 0 ||
            item.prepTimeMinutes !== null) && (
            <dl className="mt-4 m-0 space-y-1.5 border-t border-olive-nocturne/10 pt-3 text-xs text-charcoal-olive/80">
              {item.dietaryTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <dt className="sr-only">Dietary tags</dt>
                  {item.dietaryTags.map((tag) => (
                    <dd
                      key={tag}
                      className="m-0 rounded-[2px] border border-olive-nocturne/20 bg-limestone/45 px-2 py-0.5 text-[11px] font-medium text-olive-nocturne"
                    >
                      {formatDietaryTagLabel(tag)}
                    </dd>
                  ))}
                </div>
              )}

              {item.allergens.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  <dt className="font-semibold text-olive-nocturne">Allergens:</dt>
                  <dd className="m-0">{item.allergens.join(', ')}</dd>
                </div>
              )}

              {item.prepTimeMinutes !== null && (
                <div className="flex flex-wrap gap-1">
                  <dt className="font-semibold text-olive-nocturne">Prep time:</dt>
                  <dd className="m-0 tabular-nums">
                    ~{String(item.prepTimeMinutes)} mins
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>

      <div className="border-t border-olive-nocturne/15 px-5 py-4">
        {isSoldOut ? (
          <Button
            variant="secondary"
            disabled
            aria-disabled="true"
            className="w-full"
          >
            Currently Sold Out
          </Button>
        ) : hasOptionGroups ? (
          <Button
            variant="primary"
            onClick={(event) => {
              onCustomize(item, event.currentTarget);
            }}
            className="w-full"
          >
            <span>Customize &amp; Add</span>
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              onClick={() => {
                onQuickAdd(item);
              }}
              className="flex-1"
            >
              <PlusIcon />
              <span>{justAdded ? 'Added to Cart' : 'Add to Cart'}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={(event) => {
                onCustomize(item, event.currentTarget);
              }}
              aria-label={`Choose quantity and details for ${item.name}`}
              className="px-3.5"
            >
              Qty
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
