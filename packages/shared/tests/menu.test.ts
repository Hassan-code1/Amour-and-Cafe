import { describe, expect, it } from 'vitest';
import {
  buildCartLineSignature,
  calculateCartLineTotalPaise,
  calculateCartLineUnitPricePaise,
  clampCartQuantity,
  extractAvailableDietaryTags,
  filterMenuItems,
  formatPaiseToInr,
  formatPriceDeltaInr,
  MAX_CART_LINE_QUANTITY,
  MenuCatalogResponseSchema,
  PROVISIONAL_MENU_CATALOG,
  reconcileCartWithMenu,
  validateItemOptionSelections,
  type CartItem,
  type MenuItemDto,
} from '../src/menu.js';

describe('menu schemas, option validation, quantity handling, and cart calculations', () => {
  it('validates PROVISIONAL_MENU_CATALOG and extracts only owner-provided dietary tags', () => {
    const parsed = MenuCatalogResponseSchema.safeParse({
      data: PROVISIONAL_MENU_CATALOG,
    });
    expect(parsed.success).toBe(true);
    expect(extractAvailableDietaryTags(PROVISIONAL_MENU_CATALOG.items)).toEqual([
      'vegan',
      'vegetarian',
    ]);
    expect(
      extractAvailableDietaryTags([
        { dietaryTags: ['  Gluten-Free ', 'vegan', 'VEGAN'] },
      ]),
    ).toEqual(['gluten-free', 'vegan']);
  });

  it('formats INR prices and price deltas cleanly', () => {
    expect(formatPaiseToInr(24000)).toBe('₹240');
    expect(formatPaiseToInr(24550)).toBe('₹245.50');
    expect(formatPriceDeltaInr(0)).toBe('Included');
    expect(formatPriceDeltaInr(4500)).toBe('+₹45');
    expect(formatPriceDeltaInr(-1500)).toBe('-₹15');
  });

  it('enforces required single-select and optional multi-select min/max option rules', () => {
    const latte = PROVISIONAL_MENU_CATALOG.items.find(
      (item) => item.slug === 'placeholder-house-latte',
    );
    expect(latte).toBeDefined();
    if (!latte) return;

    // Missing required groups
    const missingRequired = validateItemOptionSelections(latte, []);
    expect(missingRequired.valid).toBe(false);
    expect(missingRequired.groupErrors).toHaveLength(2);

    // Valid required selections without optional additions
    const validRequiredOnly = validateItemOptionSelections(latte, [
      '00000000-0000-4000-8000-000000000501', // Whole Milk (+0)
      '00000000-0000-4000-8000-000000000503', // Regular (+0)
    ]);
    expect(validRequiredOnly.valid).toBe(true);
    expect(validRequiredOnly.optionsDeltaPaise).toBe(0);

    // Valid required + 2 optional additions (at maxSelect = 2)
    const validWithOptional = validateItemOptionSelections(latte, [
      '00000000-0000-4000-8000-000000000502', // Oat Milk (+4500)
      '00000000-0000-4000-8000-000000000504', // Large (+5000)
      '00000000-0000-4000-8000-000000000505', // Extra Shot (+6000)
      '00000000-0000-4000-8000-000000000506', // Jaggery Syrup (+3500)
    ]);
    expect(validWithOptional.valid).toBe(true);
    expect(validWithOptional.optionsDeltaPaise).toBe(19000);

    // Selecting an unavailable option fails validation
    const unavailableOption = validateItemOptionSelections(latte, [
      '00000000-0000-4000-8000-000000000501',
      '00000000-0000-4000-8000-000000000503',
      '00000000-0000-4000-8000-000000000507', // Seasonal Cardamom Foam (unavailable)
    ]);
    expect(unavailableOption.valid).toBe(false);
    expect(
      unavailableOption.groupErrors.some((err) =>
        err.message.includes('currently unavailable'),
      ),
    ).toBe(true);

    // Exceeding maxSelect fails validation
    const multiSelectItem: MenuItemDto = {
      ...latte,
      optionGroups: [
        {
          id: 'grp-toppings',
          name: 'Toppings',
          isRequired: true,
          minSelect: 1,
          maxSelect: 2,
          sortOrder: 1,
          options: [
            { id: 't1', name: 'T1', priceDeltaPaise: 1000, isAvailable: true, sortOrder: 1 },
            { id: 't2', name: 'T2', priceDeltaPaise: 2000, isAvailable: true, sortOrder: 2 },
            { id: 't3', name: 'T3', priceDeltaPaise: 3000, isAvailable: true, sortOrder: 3 },
          ],
        },
      ],
    };

    expect(validateItemOptionSelections(multiSelectItem, ['t1', 't2', 't3']).valid).toBe(
      false,
    );
    expect(validateItemOptionSelections(multiSelectItem, ['unknown-id']).valid).toBe(
      false,
    );
  });

  it('handles quantity clamping, cart signatures, and integer paise line totals', () => {
    expect(clampCartQuantity(0)).toBe(1);
    expect(clampCartQuantity(-5)).toBe(1);
    expect(clampCartQuantity(Number.NaN)).toBe(1);
    expect(clampCartQuantity(3.9)).toBe(3);
    expect(clampCartQuantity(MAX_CART_LINE_QUANTITY + 10)).toBe(
      MAX_CART_LINE_QUANTITY,
    );

    const unit = calculateCartLineUnitPricePaise(24000, [
      { priceDeltaPaise: 4500 },
      { priceDeltaPaise: 5000 },
    ]);
    expect(unit).toBe(33500);
    expect(calculateCartLineTotalPaise(unit, 3)).toBe(100500);

    // Option order does not change signature
    expect(buildCartLineSignature('item-1', ['opt-b', 'opt-a'])).toBe(
      buildCartLineSignature('item-1', ['opt-a', 'opt-b', 'opt-a']),
    );
  });

  it('filters menu items by category, search, and dietary tag', () => {
    const items = PROVISIONAL_MENU_CATALOG.items;
    expect(filterMenuItems(items, { category: 'placeholder-bakery-plates' })).toHaveLength(
      1,
    );
    expect(filterMenuItems(items, { dietary: 'vegan' })).toHaveLength(2);
    expect(filterMenuItems(items, { search: 'croissant' })).toHaveLength(1);
    expect(
      filterMenuItems(items, { category: 'placeholder-coffee-espresso', dietary: 'vegan' }),
    ).toHaveLength(1);
  });

  it('reconciles cart items when menu prices, item availability, or option rules change', () => {
    const latte = PROVISIONAL_MENU_CATALOG.items[0];
    const pourOver = PROVISIONAL_MENU_CATALOG.items[1];
    expect(latte && pourOver).toBeTruthy();
    if (!latte || !pourOver) return;

    const initialCart: CartItem[] = [
      {
        lineId: 'line-latte',
        menuItemId: latte.id,
        menuItemSlug: latte.slug,
        itemName: latte.name,
        unitBasePricePaise: 24000,
        selectedOptions: [
          {
            optionId: '00000000-0000-4000-8000-000000000502',
            groupId: '00000000-0000-4000-8000-000000000401',
            groupName: 'Milk Choice',
            optionName: 'Oat Milk',
            priceDeltaPaise: 4500,
          },
          {
            optionId: '00000000-0000-4000-8000-000000000503',
            groupId: '00000000-0000-4000-8000-000000000402',
            groupName: 'Cup Size',
            optionName: 'Regular (240 ml)',
            priceDeltaPaise: 0,
          },
        ],
        quantity: 2,
        addedAt: '2026-12-14T10:00:00.000Z',
      },
      {
        lineId: 'line-pourover',
        menuItemId: pourOver.id,
        menuItemSlug: pourOver.slug,
        itemName: pourOver.name,
        unitBasePricePaise: 26000,
        selectedOptions: [],
        quantity: 1,
        addedAt: '2026-12-14T10:05:00.000Z',
      },
      {
        lineId: 'line-archived',
        menuItemId: 'archived-item-id',
        menuItemSlug: 'archived-item',
        itemName: 'Old Seasonal Tart',
        unitBasePricePaise: 30000,
        selectedOptions: [],
        quantity: 1,
        addedAt: '2026-12-14T10:06:00.000Z',
      },
    ];

    // Simulate backend menu changes: latte price increased +2000, pourOver became sold out
    const updatedMenu: MenuItemDto[] = [
      { ...latte, basePricePaise: 26000 },
      { ...pourOver, isAvailable: false },
    ];

    const summary = reconcileCartWithMenu(initialCart, updatedMenu);
    expect(summary.hasPriceChanges).toBe(true);
    expect(summary.hasUnavailableItems).toBe(true);
    expect(summary.totalQuantity).toBe(4);
    expect(summary.activeQuantity).toBe(2);

    const latteLine = summary.items.find((entry) => entry.item.lineId === 'line-latte');
    expect(latteLine?.status).toBe('available');
    expect(latteLine?.priceChange).toEqual({
      previousUnitPricePaise: 28500,
      currentUnitPricePaise: 30500,
    });
    expect(latteLine?.lineTotalPaise).toBe(61000);
    expect(summary.estimatedSubtotalPaise).toBe(61000);

    const pourOverLine = summary.items.find(
      (entry) => entry.item.lineId === 'line-pourover',
    );
    expect(pourOverLine?.status).toBe('sold_out');
    expect(pourOverLine?.isOrderable).toBe(false);
    expect(pourOverLine?.lineTotalPaise).toBe(0);

    const archivedLine = summary.items.find(
      (entry) => entry.item.lineId === 'line-archived',
    );
    expect(archivedLine?.status).toBe('removed');
    expect(archivedLine?.isOrderable).toBe(false);
  });
});
