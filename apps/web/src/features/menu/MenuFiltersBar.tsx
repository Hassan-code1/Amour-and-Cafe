import {
  formatDietaryTagLabel,
  type MenuCategoryDto,
} from '@cafe/shared';
import { CloseIcon, SearchIcon } from '../../components/ui/Icons';

export interface MenuFiltersBarProps {
  categories: readonly MenuCategoryDto[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  availableDietaryTags: readonly string[];
  selectedDietaryTag: string;
  onSelectDietaryTag: (tag: string) => void;
  totalMatchingCount: number;
  isLoading: boolean;
  onResetFilters: () => void;
}

export function MenuFiltersBar({
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  availableDietaryTags,
  selectedDietaryTag,
  onSelectDietaryTag,
  totalMatchingCount,
  isLoading,
  onResetFilters,
}: MenuFiltersBarProps) {
  const hasActiveFilters =
    selectedCategory !== '' ||
    searchQuery.trim() !== '' ||
    selectedDietaryTag !== '';

  return (
    <section
      aria-label="Menu filters and category navigation"
      className="z-30 border-b border-olive-nocturne/15 bg-parchment md:sticky md:top-[var(--site-header-offset,77px)] md:transition-[top] md:duration-300 md:ease-out motion-reduce:transition-none"
    >
      <div className="editorial-container py-4 space-y-4">
        <div
          role="tablist"
          aria-label="Menu categories"
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === ''}
            onClick={() => {
              onSelectCategory('');
            }}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-[2px] border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
              selectedCategory === ''
                ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne hover:bg-limestone/50'
            }`}
          >
            All Categories
          </button>

          {categories.map((category) => {
            const isSelected = selectedCategory === category.slug;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  onSelectCategory(category.slug);
                }}
                className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center whitespace-nowrap rounded-[2px] border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                  isSelected
                    ? 'border-olive-nocturne bg-olive-nocturne text-parchment'
                    : 'border-olive-nocturne/25 bg-parchment text-olive-nocturne hover:border-olive-nocturne hover:bg-limestone/50'
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="w-full md:max-w-sm">
            <label
              htmlFor="menu-search-input"
              className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-olive/80"
            >
              Search Menu
            </label>
            <div className="relative mt-1.5 flex items-center">
              <SearchIcon className="pointer-events-none absolute left-3 h-4 w-4 text-olive-nocturne/60" />
              <input
                id="menu-search-input"
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  onSearchChange(event.target.value);
                }}
                placeholder="Search drinks, pastries, or notes..."
                className="min-h-[44px] w-full rounded-[2px] border border-olive-nocturne/30 bg-parchment py-2 pr-11 pl-9 text-sm text-olive-nocturne placeholder:text-charcoal-olive/55 focus:border-oxblood focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                  }}
                  aria-label="Clear menu search"
                  className="absolute right-0 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[2px] text-charcoal-olive hover:text-oxblood"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {availableDietaryTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-charcoal-olive/80">
                Dietary:
              </span>
              {availableDietaryTags.map((tag) => {
                const isSelected = selectedDietaryTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectDietaryTag(isSelected ? '' : tag);
                    }}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-[2px] border px-3.5 py-2 text-xs font-semibold tracking-[0.06em] transition-colors ${
                      isSelected
                        ? 'border-oxblood bg-oxblood text-parchment'
                        : 'border-olive-nocturne/25 bg-limestone/45 text-olive-nocturne hover:border-olive-nocturne'
                    }`}
                  >
                    {formatDietaryTagLabel(tag)}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-olive/80">
          <p role="status" aria-live="polite" className="m-0 tabular-nums">
            {isLoading
              ? 'Loading menu items...'
              : `Showing ${String(totalMatchingCount)} menu ${totalMatchingCount === 1 ? 'item' : 'items'}`}
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-oxblood underline underline-offset-4 hover:text-olive-nocturne"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
