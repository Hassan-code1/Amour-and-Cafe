import {
  filterMenuItems,
  formatDietaryTagLabel,
  type MenuCatalogDto,
  type MenuItemDto,
} from '@cafe/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCart } from '../../app/cart-store';
import { PageIntro } from '../../components/layout/PageIntro';
import { Button } from '../../components/ui/Button';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { MobileCartBar } from '../../features/cart/MobileCartBar';
import { MenuFiltersBar } from '../../features/menu/MenuFiltersBar';
import { MenuItemCard } from '../../features/menu/MenuItemCard';
import { fetchPublicMenu } from '../../lib/api';
import { EditorialReveal, refreshScrollTriggers } from '../../lib/motion';

type MenuLoadState = 'loading' | 'ready' | 'error';

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') ?? '';

  const [catalog, setCatalog] = useState<MenuCatalogDto | null>(null);
  const [loadState, setLoadState] = useState<MenuLoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDietaryTag, setSelectedDietaryTag] = useState('');
  const [recentlyAddedItemId, setRecentlyAddedItemId] = useState<string | null>(
    null,
  );

  const {
    syncMenuCatalog,
    openAddCustomizer,
    addItem,
    lastAnnouncement,
    summary,
  } = useCart();

  const handleRetry = useCallback(() => {
    setLoadState('loading');
    setLoadError(null);
    setRefreshToken((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchPublicMenu({}, controller.signal).then(
      (data) => {
        setCatalog(data);
        setLoadState('ready');
        setLoadError(null);
        syncMenuCatalog(data.items);
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load menu catalog right now.';
        setLoadError(message);
        setLoadState('error');
      },
    );

    return () => {
      controller.abort();
    };
  }, [refreshToken, syncMenuCatalog]);

  const handleSelectCategory = useCallback(
    (slug: string) => {
      setSelectedCategory(slug);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (slug) {
            next.set('category', slug);
          } else {
            next.delete('category');
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleResetFilters = useCallback(() => {
    handleSelectCategory('');
    setSearchQuery('');
    setSelectedDietaryTag('');
  }, [handleSelectCategory]);

  const handleQuickAdd = useCallback(
    (item: MenuItemDto) => {
      const result = addItem(item, [], 1);
      if (result.ok) {
        setRecentlyAddedItemId(item.id);
        window.setTimeout(() => {
          setRecentlyAddedItemId((prev) => (prev === item.id ? null : prev));
        }, 1800);
      }
    },
    [addItem],
  );

  const filteredItems = useMemo(() => {
    if (!catalog) {
      return [];
    }
    return filterMenuItems(catalog.items, {
      category: selectedCategory || undefined,
      search: searchQuery.trim() || undefined,
      dietary: selectedDietaryTag || undefined,
    });
  }, [catalog, selectedCategory, searchQuery, selectedDietaryTag]);

  const groupedSections = useMemo(() => {
    if (!catalog) {
      return [];
    }

    return catalog.categories
      .map((category) => ({
        category,
        items: filteredItems.filter(
          (item) => item.categoryId === category.id,
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [catalog, filteredItems]);

  useEffect(() => {
    if (loadState !== 'ready' || typeof window === 'undefined') {
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      refreshScrollTriggers(true);
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [loadState, groupedSections.length, filteredItems.length]);

  return (
    <>
      <PageIntro
        eyebrow="Espresso Bar &amp; Bakery"
        title="Menu"
        lead="Prepared to order for your table or counter pickup at Amour and Cafe. Select an item to customize milk, size, or serving preferences."
        breadcrumbLabel="Menu"
        aside={
          <aside className="border-l-2 border-olive-nocturne/30 py-1 pl-4 text-xs leading-relaxed text-charcoal-olive/90">
            <strong className="font-semibold text-olive-nocturne">
              Fresh Prep &amp; Allergens:
            </strong>{' '}
            Dietary tags reflect kitchen-verified ingredients. Please alert our
            counter team to severe allergies; totals are recalculated on the
            server at checkout.
          </aside>
        }
      />

      <MenuFiltersBar
        categories={catalog?.categories ?? []}
        selectedCategory={selectedCategory}
        onSelectCategory={handleSelectCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        availableDietaryTags={catalog?.availableDietaryTags ?? []}
        selectedDietaryTag={selectedDietaryTag}
        onSelectDietaryTag={setSelectedDietaryTag}
        totalMatchingCount={filteredItems.length}
        isLoading={loadState === 'loading'}
        onResetFilters={handleResetFilters}
      />

      {lastAnnouncement && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-olive-nocturne/15 bg-limestone/45"
        >
          <div className="editorial-container py-2.5 text-xs font-medium text-olive-nocturne">
            {lastAnnouncement}
          </div>
        </div>
      )}

      <section
        aria-label="Menu catalog"
        className={`bg-parchment py-12 md:py-16 ${
          summary.totalQuantity > 0 ? 'pb-28 md:pb-16' : ''
        }`}
      >
        <div className="editorial-container">
          {loadState === 'loading' && (
            <div
              role="status"
              aria-live="polite"
              className="space-y-8"
            >
              <p className="m-0 text-sm font-medium text-charcoal-olive">
                Fetching current menu categories and availability...
              </p>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    aria-hidden="true"
                    className="h-80 rounded-[2px] border border-olive-nocturne/15 bg-limestone/40 p-5"
                  />
                ))}
              </div>
            </div>
          )}

          {loadState === 'error' && (
            <div
              role="alert"
              className="rounded-[2px] border border-oxblood/35 bg-oxblood/10 p-6 text-oxblood"
            >
              <h2 className="m-0 font-display text-2xl font-medium">
                Unable to load the menu
              </h2>
              <p className="mt-2 text-sm">
                {loadError ?? 'A connection error occurred while loading items.'}
              </p>
              <div className="mt-4">
                <Button variant="primary" onClick={handleRetry}>
                  Retry
                </Button>
              </div>
            </div>
          )}

          {loadState === 'ready' && catalog && catalog.items.length === 0 && (
            <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/35 p-8 text-center">
              <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                Menu items are not published yet
              </h2>
              <p className="mt-2 text-sm text-charcoal-olive">
                Check back shortly or contact the cafe for today&apos;s counter
                offerings.
              </p>
            </div>
          )}

          {loadState === 'ready' &&
            catalog &&
            catalog.items.length > 0 &&
            filteredItems.length === 0 && (
              <div className="rounded-[2px] border border-olive-nocturne/20 bg-limestone/35 p-8 text-center">
                <h2 className="m-0 font-display text-2xl font-medium text-olive-nocturne">
                  No menu items match your filters
                </h2>
                <p className="mt-2 text-sm text-charcoal-olive">
                  {selectedDietaryTag
                    ? `No items currently match the "${formatDietaryTagLabel(selectedDietaryTag)}" filter with your active search or category.`
                    : 'Try clearing your search term or switching back to all categories.'}
                </p>
                <div className="mt-5">
                  <Button variant="secondary" onClick={handleResetFilters}>
                    Reset All Filters
                  </Button>
                </div>
              </div>
            )}

          {loadState === 'ready' && groupedSections.length > 0 && (
            <div className="space-y-14">
              {groupedSections.map(({ category, items }) => (
                <section
                  key={category.id}
                  aria-labelledby={`category-${category.slug}`}
                >
                  <div className="border-b border-olive-nocturne/15 pb-4">
                    <Eyebrow tone="oxblood" className="tabular-nums">
                      {String(items.length)}{' '}
                      {items.length === 1 ? 'Offering' : 'Offerings'}
                    </Eyebrow>
                    <h2
                      id={`category-${category.slug}`}
                      className="mt-1.5 font-display text-[30px] leading-tight font-medium text-olive-nocturne md:text-[36px]"
                    >
                      {category.name}
                    </h2>
                    {category.description && (
                      <p className="mt-2 max-w-2xl text-sm text-charcoal-olive/85">
                        {category.description}
                      </p>
                    )}
                  </div>

                  <EditorialReveal
                    staggerSelector="[data-menu-card]"
                    className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                  >
                    {items.map((item) => (
                      <MenuItemCard
                        key={item.id}
                        item={item}
                        onCustomize={openAddCustomizer}
                        onQuickAdd={handleQuickAdd}
                        justAdded={recentlyAddedItemId === item.id}
                      />
                    ))}
                  </EditorialReveal>
                </section>
              ))}
            </div>
          )}
        </div>
      </section>

      <MobileCartBar />
    </>
  );
}
