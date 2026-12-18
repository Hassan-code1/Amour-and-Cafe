import { z } from 'zod';
import { createApiResponseSchema } from './api.js';

export const MAX_CART_LINE_QUANTITY = 25;

export const MenuOptionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  priceDeltaPaise: z.number().int(),
  isAvailable: z.boolean(),
  sortOrder: z.number().int(),
});
export type MenuOptionDto = z.infer<typeof MenuOptionSchema>;

export const MenuOptionGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  isRequired: z.boolean(),
  minSelect: z.number().int().nonnegative(),
  maxSelect: z.number().int().positive(),
  sortOrder: z.number().int(),
  options: z.array(MenuOptionSchema),
});
export type MenuOptionGroupDto = z.infer<typeof MenuOptionGroupSchema>;

export const MenuCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable(),
  sortOrder: z.number().int(),
});
export type MenuCategoryDto = z.infer<typeof MenuCategorySchema>;

export const MenuItemSchema = z.object({
  id: z.string().min(1),
  categoryId: z.string().min(1),
  categorySlug: z.string().min(1),
  categoryName: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string(),
  basePricePaise: z.number().int().nonnegative(),
  imageUrl: z.string().nullable(),
  imageAlt: z.string(),
  dietaryTags: z.array(z.string()),
  allergens: z.array(z.string()),
  prepTimeMinutes: z.number().int().positive().nullable(),
  isAvailable: z.boolean(),
  isFeatured: z.boolean(),
  sortOrder: z.number().int(),
  optionGroups: z.array(MenuOptionGroupSchema),
});
export type MenuItemDto = z.infer<typeof MenuItemSchema>;

export const MenuCatalogSchema = z.object({
  categories: z.array(MenuCategorySchema),
  items: z.array(MenuItemSchema),
  availableDietaryTags: z.array(z.string()),
  isProvisional: z.boolean(),
});
export type MenuCatalogDto = z.infer<typeof MenuCatalogSchema>;

export const MenuCatalogResponseSchema = createApiResponseSchema(MenuCatalogSchema);
export type MenuCatalogResponseDto = z.infer<typeof MenuCatalogResponseSchema>;

export const MenuItemDetailResponseSchema = createApiResponseSchema(MenuItemSchema);
export type MenuItemDetailResponseDto = z.infer<typeof MenuItemDetailResponseSchema>;

export const MenuFilterQuerySchema = z.object({
  category: z.string().trim().min(1).max(120).optional(),
  search: z.string().trim().min(1).max(120).optional(),
  dietary: z.string().trim().min(1).max(80).optional(),
});
export type MenuFilterQuery = z.infer<typeof MenuFilterQuerySchema>;

export const CartSelectedOptionSchema = z.object({
  optionId: z.string().min(1),
  groupId: z.string().min(1),
  groupName: z.string().min(1),
  optionName: z.string().min(1),
  priceDeltaPaise: z.number().int(),
});
export type CartSelectedOption = z.infer<typeof CartSelectedOptionSchema>;

export const CartItemSchema = z.object({
  lineId: z.string().min(1),
  menuItemId: z.string().min(1),
  menuItemSlug: z.string().min(1),
  itemName: z.string().min(1),
  unitBasePricePaise: z.number().int().nonnegative(),
  selectedOptions: z.array(CartSelectedOptionSchema),
  quantity: z.number().int().min(1).max(MAX_CART_LINE_QUANTITY),
  addedAt: z.string(),
});
export type CartItem = z.infer<typeof CartItemSchema>;

export const CartStorageSchema = z.object({
  version: z.literal(1),
  items: z.array(CartItemSchema),
});
export type CartStoragePayload = z.infer<typeof CartStorageSchema>;

export function normalizeDietaryTag(tag: string): string {
  return tag.trim().toLowerCase();
}

export function formatDietaryTagLabel(tag: string): string {
  const cleaned = tag.trim().replace(/[-_]+/g, ' ');
  if (!cleaned) {
    return '';
  }
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Derives filterable dietary tags strictly from verified owner-provided tags
 * attached to active menu items. Never invents unverified dietary labels.
 */
export function extractAvailableDietaryTags(
  items: readonly Pick<MenuItemDto, 'dietaryTags'>[],
): string[] {
  const seen = new Map<string, string>();
  for (const item of items) {
    for (const rawTag of item.dietaryTags) {
      const normalized = normalizeDietaryTag(rawTag);
      if (normalized && !seen.has(normalized)) {
        seen.set(normalized, normalized);
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

export function formatPaiseToInr(paise: number): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.trunc(paise));
  const rupees = absPaise / 100;
  const hasFraction = absPaise % 100 !== 0;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(rupees);

  return `${isNegative ? '-' : ''}₹${formatted}`;
}

export function formatPriceDeltaInr(priceDeltaPaise: number): string {
  if (priceDeltaPaise === 0) {
    return 'Included';
  }
  if (priceDeltaPaise > 0) {
    return `+${formatPaiseToInr(priceDeltaPaise)}`;
  }
  return formatPaiseToInr(priceDeltaPaise);
}

export function getEffectiveMinSelect(
  group: Pick<MenuOptionGroupDto, 'isRequired' | 'minSelect'>,
): number {
  return group.isRequired ? Math.max(1, group.minSelect) : Math.max(0, group.minSelect);
}

export function describeOptionGroupRule(
  group: Pick<MenuOptionGroupDto, 'isRequired' | 'minSelect' | 'maxSelect'>,
): string {
  const min = getEffectiveMinSelect(group);
  const max = Math.max(min, group.maxSelect);

  if (min === 0) {
    return max === 1 ? 'Optional · Choose up to 1' : `Optional · Choose up to ${String(max)}`;
  }
  if (min === max) {
    return `Required · Choose ${String(min)}`;
  }
  return `Required · Choose ${String(min)}–${String(max)}`;
}

export interface OptionGroupValidationError {
  groupId: string;
  groupName: string;
  message: string;
}

export interface OptionSelectionValidationResult {
  valid: boolean;
  groupErrors: OptionGroupValidationError[];
  selectedOptions: CartSelectedOption[];
  optionsDeltaPaise: number;
}

export function validateItemOptionSelections(
  item: Pick<MenuItemDto, 'optionGroups'>,
  selectedOptionIds: readonly string[],
): OptionSelectionValidationResult {
  const groupErrors: OptionGroupValidationError[] = [];
  const optionLookup = new Map<
    string,
    { group: MenuOptionGroupDto; option: MenuOptionDto }
  >();

  for (const group of item.optionGroups) {
    for (const option of group.options) {
      optionLookup.set(option.id, { group, option });
    }
  }

  const dedupedIds: string[] = [];
  const seenIds = new Set<string>();
  let hasUnknownOption = false;
  let hasUnavailableOption = false;

  for (const optionId of selectedOptionIds) {
    if (seenIds.has(optionId)) {
      continue;
    }
    seenIds.add(optionId);
    const match = optionLookup.get(optionId);
    if (!match) {
      hasUnknownOption = true;
      continue;
    }
    if (!match.option.isAvailable) {
      hasUnavailableOption = true;
      groupErrors.push({
        groupId: match.group.id,
        groupName: match.group.name,
        message: `${match.option.name} is currently unavailable.`,
      });
      continue;
    }
    dedupedIds.push(optionId);
  }

  if (hasUnknownOption) {
    groupErrors.push({
      groupId: '_unknown',
      groupName: 'Options',
      message: 'One or more selected options are no longer part of this item.',
    });
  }

  const countsByGroup = new Map<string, number>();
  for (const optionId of dedupedIds) {
    const match = optionLookup.get(optionId);
    if (match) {
      countsByGroup.set(
        match.group.id,
        (countsByGroup.get(match.group.id) ?? 0) + 1,
      );
    }
  }

  for (const group of item.optionGroups) {
    const count = countsByGroup.get(group.id) ?? 0;
    const min = getEffectiveMinSelect(group);
    const max = Math.max(min, group.maxSelect);

    if (count < min) {
      groupErrors.push({
        groupId: group.id,
        groupName: group.name,
        message:
          min === 1
            ? `Please select an option for ${group.name}.`
            : `Please select at least ${String(min)} options for ${group.name}.`,
      });
    } else if (count > max) {
      groupErrors.push({
        groupId: group.id,
        groupName: group.name,
        message: `Select at most ${String(max)} option${max === 1 ? '' : 's'} for ${group.name}.`,
      });
    }
  }

  const selectedOptions: CartSelectedOption[] = [];
  let optionsDeltaPaise = 0;

  for (const group of item.optionGroups) {
    for (const option of group.options) {
      if (seenIds.has(option.id) && option.isAvailable) {
        selectedOptions.push({
          optionId: option.id,
          groupId: group.id,
          groupName: group.name,
          optionName: option.name,
          priceDeltaPaise: option.priceDeltaPaise,
        });
        optionsDeltaPaise += option.priceDeltaPaise;
      }
    }
  }

  return {
    valid: groupErrors.length === 0 && !hasUnknownOption && !hasUnavailableOption,
    groupErrors,
    selectedOptions,
    optionsDeltaPaise,
  };
}

export function clampCartQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) {
    return 1;
  }
  const rounded = Math.trunc(quantity);
  if (rounded < 1) {
    return 1;
  }
  if (rounded > MAX_CART_LINE_QUANTITY) {
    return MAX_CART_LINE_QUANTITY;
  }
  return rounded;
}

export function calculateCartLineUnitPricePaise(
  unitBasePricePaise: number,
  selectedOptions: readonly Pick<CartSelectedOption, 'priceDeltaPaise'>[],
): number {
  const deltaSum = selectedOptions.reduce(
    (sum, option) => sum + option.priceDeltaPaise,
    0,
  );
  return Math.max(0, unitBasePricePaise + deltaSum);
}

export function calculateCartLineTotalPaise(
  unitPricePaise: number,
  quantity: number,
): number {
  return Math.max(0, unitPricePaise) * clampCartQuantity(quantity);
}

export function buildCartLineSignature(
  menuItemId: string,
  selectedOptionIds: readonly string[],
): string {
  const sorted = [...new Set(selectedOptionIds)].sort((a, b) => a.localeCompare(b));
  return `${menuItemId}::${sorted.join(',')}`;
}

export type CartItemSyncStatus =
  | 'available'
  | 'sold_out'
  | 'removed'
  | 'option_unavailable'
  | 'options_changed';

export interface CartPriceChangeNotice {
  previousUnitPricePaise: number;
  currentUnitPricePaise: number;
}

export interface ReconciledCartItem {
  item: CartItem;
  status: CartItemSyncStatus;
  statusMessage: string | null;
  liveMenuItem: MenuItemDto | null;
  unitPricePaise: number;
  lineTotalPaise: number;
  priceChange: CartPriceChangeNotice | null;
  isOrderable: boolean;
}

export interface CartReconciliationSummary {
  items: ReconciledCartItem[];
  totalQuantity: number;
  activeQuantity: number;
  estimatedSubtotalPaise: number;
  hasUnavailableItems: boolean;
  hasPriceChanges: boolean;
}

/**
 * Reconciles persisted client cart items against live menu catalog data
 * so stale prices, sold-out items, archived items, and option changes
 * are surfaced transparently before checkout.
 */
export function reconcileCartWithMenu(
  cartItems: readonly CartItem[],
  liveMenuItems: readonly MenuItemDto[] | null,
): CartReconciliationSummary {
  const itemById = new Map<string, MenuItemDto>();
  if (liveMenuItems) {
    for (const menuItem of liveMenuItems) {
      itemById.set(menuItem.id, menuItem);
    }
  }

  const reconciled: ReconciledCartItem[] = [];
  let totalQuantity = 0;
  let activeQuantity = 0;
  let estimatedSubtotalPaise = 0;
  let hasUnavailableItems = false;
  let hasPriceChanges = false;

  for (const cartItem of cartItems) {
    const qty = clampCartQuantity(cartItem.quantity);
    totalQuantity += qty;

    const storedUnitPricePaise = calculateCartLineUnitPricePaise(
      cartItem.unitBasePricePaise,
      cartItem.selectedOptions,
    );

    if (!liveMenuItems) {
      const lineTotalPaise = calculateCartLineTotalPaise(storedUnitPricePaise, qty);
      activeQuantity += qty;
      estimatedSubtotalPaise += lineTotalPaise;
      reconciled.push({
        item: { ...cartItem, quantity: qty },
        status: 'available',
        statusMessage: null,
        liveMenuItem: null,
        unitPricePaise: storedUnitPricePaise,
        lineTotalPaise,
        priceChange: null,
        isOrderable: true,
      });
      continue;
    }

    const liveItem = itemById.get(cartItem.menuItemId) ?? null;

    if (!liveItem) {
      hasUnavailableItems = true;
      reconciled.push({
        item: { ...cartItem, quantity: qty },
        status: 'removed',
        statusMessage: 'No longer available on the menu. Remove to continue.',
        liveMenuItem: null,
        unitPricePaise: storedUnitPricePaise,
        lineTotalPaise: 0,
        priceChange: null,
        isOrderable: false,
      });
      continue;
    }

    const liveOptionById = new Map<
      string,
      { group: MenuOptionGroupDto; option: MenuOptionDto }
    >();
    for (const group of liveItem.optionGroups) {
      for (const option of group.options) {
        liveOptionById.set(option.id, { group, option });
      }
    }

    let missingOrSoldOutOptionName: string | null = null;
    const syncedOptions: CartSelectedOption[] = [];

    for (const selected of cartItem.selectedOptions) {
      const match = liveOptionById.get(selected.optionId);
      if (!match || !match.option.isAvailable) {
        missingOrSoldOutOptionName = selected.optionName;
        syncedOptions.push(selected);
      } else {
        syncedOptions.push({
          optionId: match.option.id,
          groupId: match.group.id,
          groupName: match.group.name,
          optionName: match.option.name,
          priceDeltaPaise: match.option.priceDeltaPaise,
        });
      }
    }

    const liveUnitPricePaise = calculateCartLineUnitPricePaise(
      liveItem.basePricePaise,
      syncedOptions,
    );
    const priceChanged = liveUnitPricePaise !== storedUnitPricePaise;
    const priceChange: CartPriceChangeNotice | null = priceChanged
      ? {
          previousUnitPricePaise: storedUnitPricePaise,
          currentUnitPricePaise: liveUnitPricePaise,
        }
      : null;

    if (priceChanged) {
      hasPriceChanges = true;
    }

    const updatedCartItem: CartItem = {
      ...cartItem,
      menuItemSlug: liveItem.slug,
      itemName: liveItem.name,
      unitBasePricePaise: liveItem.basePricePaise,
      selectedOptions: syncedOptions,
      quantity: qty,
    };

    if (!liveItem.isAvailable) {
      hasUnavailableItems = true;
      reconciled.push({
        item: updatedCartItem,
        status: 'sold_out',
        statusMessage: 'Currently sold out. Remove this item to continue.',
        liveMenuItem: liveItem,
        unitPricePaise: liveUnitPricePaise,
        lineTotalPaise: 0,
        priceChange,
        isOrderable: false,
      });
      continue;
    }

    if (missingOrSoldOutOptionName) {
      hasUnavailableItems = true;
      reconciled.push({
        item: updatedCartItem,
        status: 'option_unavailable',
        statusMessage: `Option "${missingOrSoldOutOptionName}" is no longer available. Update options or remove.`,
        liveMenuItem: liveItem,
        unitPricePaise: liveUnitPricePaise,
        lineTotalPaise: 0,
        priceChange,
        isOrderable: false,
      });
      continue;
    }

    const optionValidation = validateItemOptionSelections(
      liveItem,
      syncedOptions.map((opt) => opt.optionId),
    );
    if (!optionValidation.valid) {
      hasUnavailableItems = true;
      reconciled.push({
        item: updatedCartItem,
        status: 'options_changed',
        statusMessage:
          optionValidation.groupErrors[0]?.message ??
          'Customization requirements changed. Please review your selections.',
        liveMenuItem: liveItem,
        unitPricePaise: liveUnitPricePaise,
        lineTotalPaise: 0,
        priceChange,
        isOrderable: false,
      });
      continue;
    }

    const lineTotalPaise = calculateCartLineTotalPaise(liveUnitPricePaise, qty);
    activeQuantity += qty;
    estimatedSubtotalPaise += lineTotalPaise;

    reconciled.push({
      item: updatedCartItem,
      status: 'available',
      statusMessage: null,
      liveMenuItem: liveItem,
      unitPricePaise: liveUnitPricePaise,
      lineTotalPaise,
      priceChange,
      isOrderable: true,
    });
  }

  return {
    items: reconciled,
    totalQuantity,
    activeQuantity,
    estimatedSubtotalPaise,
    hasUnavailableItems,
    hasPriceChanges,
  };
}

export function filterMenuItems(
  items: readonly MenuItemDto[],
  filters: MenuFilterQuery,
): MenuItemDto[] {
  const categoryFilter = filters.category?.trim().toLowerCase();
  const searchFilter = filters.search?.trim().toLowerCase();
  const dietaryFilter = filters.dietary ? normalizeDietaryTag(filters.dietary) : '';

  return items.filter((item) => {
    if (categoryFilter && item.categorySlug.toLowerCase() !== categoryFilter) {
      return false;
    }
    if (dietaryFilter) {
      const hasTag = item.dietaryTags.some(
        (tag) => normalizeDietaryTag(tag) === dietaryFilter,
      );
      if (!hasTag) {
        return false;
      }
    }
    if (searchFilter) {
      const haystack = `${item.name} ${item.description} ${item.categoryName}`.toLowerCase();
      if (!haystack.includes(searchFilter)) {
        return false;
      }
    }
    return true;
  });
}

const PROVISIONAL_CATEGORIES: readonly MenuCategoryDto[] = [
  {
    id: '00000000-0000-4000-8000-000000000201',
    name: 'Coffee & Espresso',
    slug: 'placeholder-coffee-espresso',
    description:
      'Espresso pulled to order with textured milk, alongside hand-brewed filter coffee.',
    sortOrder: 1,
  },
  {
    id: '00000000-0000-4000-8000-000000000202',
    name: 'Cold Brews & Tea',
    slug: 'placeholder-cold-brews-tea',
    description:
      'Slow-steeped chilled coffees and steeped leaves made for Kota afternoons.',
    sortOrder: 2,
  },
  {
    id: '00000000-0000-4000-8000-000000000203',
    name: 'Bakery & Plates',
    slug: 'placeholder-bakery-plates',
    description:
      'Flaky laminated pastries and warm counter bakes to pair with your cup.',
    sortOrder: 3,
  },
];

const PROVISIONAL_ITEMS: readonly MenuItemDto[] = [
  {
    id: '00000000-0000-4000-8000-000000000301',
    categoryId: '00000000-0000-4000-8000-000000000201',
    categorySlug: 'placeholder-coffee-espresso',
    categoryName: 'Coffee & Espresso',
    name: 'House Latte',
    slug: 'placeholder-house-latte',
    description:
      'Double shot of house espresso folded into velvety steamed milk—balanced, comforting, and served in warm stoneware.',
    basePricePaise: 24000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegetarian'],
    allergens: ['milk'],
    prepTimeMinutes: 5,
    isAvailable: true,
    isFeatured: true,
    sortOrder: 1,
    optionGroups: [
      {
        id: '00000000-0000-4000-8000-000000000401',
        name: 'Milk Choice',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        sortOrder: 1,
        options: [
          {
            id: '00000000-0000-4000-8000-000000000501',
            name: 'Whole Milk',
            priceDeltaPaise: 0,
            isAvailable: true,
            sortOrder: 1,
          },
          {
            id: '00000000-0000-4000-8000-000000000502',
            name: 'Oat Milk',
            priceDeltaPaise: 4500,
            isAvailable: true,
            sortOrder: 2,
          },
        ],
      },
      {
        id: '00000000-0000-4000-8000-000000000402',
        name: 'Cup Size',
        isRequired: true,
        minSelect: 1,
        maxSelect: 1,
        sortOrder: 2,
        options: [
          {
            id: '00000000-0000-4000-8000-000000000503',
            name: 'Regular (240 ml)',
            priceDeltaPaise: 0,
            isAvailable: true,
            sortOrder: 1,
          },
          {
            id: '00000000-0000-4000-8000-000000000504',
            name: 'Large (360 ml)',
            priceDeltaPaise: 5000,
            isAvailable: true,
            sortOrder: 2,
          },
        ],
      },
      {
        id: '00000000-0000-4000-8000-000000000403',
        name: 'Optional Additions',
        isRequired: false,
        minSelect: 0,
        maxSelect: 2,
        sortOrder: 3,
        options: [
          {
            id: '00000000-0000-4000-8000-000000000505',
            name: 'Extra Espresso Shot',
            priceDeltaPaise: 6000,
            isAvailable: true,
            sortOrder: 1,
          },
          {
            id: '00000000-0000-4000-8000-000000000506',
            name: 'House Jaggery Syrup',
            priceDeltaPaise: 3500,
            isAvailable: true,
            sortOrder: 2,
          },
          {
            id: '00000000-0000-4000-8000-000000000507',
            name: 'Seasonal Cardamom Foam',
            priceDeltaPaise: 4000,
            isAvailable: false,
            sortOrder: 3,
          },
        ],
      },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000302',
    categoryId: '00000000-0000-4000-8000-000000000201',
    categorySlug: 'placeholder-coffee-espresso',
    categoryName: 'Coffee & Espresso',
    name: 'Single-Origin Pour Over',
    slug: 'placeholder-pour-over',
    description:
      'Clean, aromatic hand-brewed filter coffee poured slowly to highlight clarity and bright, lingering notes.',
    basePricePaise: 26000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegan'],
    allergens: [],
    prepTimeMinutes: 7,
    isAvailable: true,
    isFeatured: true,
    sortOrder: 2,
    optionGroups: [],
  },
  {
    id: '00000000-0000-4000-8000-000000000303',
    categoryId: '00000000-0000-4000-8000-000000000202',
    categorySlug: 'placeholder-cold-brews-tea',
    categoryName: 'Cold Brews & Tea',
    name: 'Cold Brew Reserve',
    slug: 'placeholder-cold-brew',
    description:
      'Slow-steeped chilled black coffee with a smooth cocoa finish and gentle sweetness over ice.',
    basePricePaise: 22000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegan'],
    allergens: [],
    prepTimeMinutes: 2,
    isAvailable: false,
    isFeatured: false,
    sortOrder: 1,
    optionGroups: [],
  },
  {
    id: '00000000-0000-4000-8000-000000000304',
    categoryId: '00000000-0000-4000-8000-000000000203',
    categorySlug: 'placeholder-bakery-plates',
    categoryName: 'Bakery & Plates',
    name: 'Butter Croissant',
    slug: 'placeholder-butter-croissant',
    description:
      'Golden, crisp-layered laminated pastry with a tender honeycomb crumb—warmed to order for morning coffee.',
    basePricePaise: 18000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegetarian'],
    allergens: ['gluten', 'milk'],
    prepTimeMinutes: 3,
    isAvailable: true,
    isFeatured: true,
    sortOrder: 1,
    optionGroups: [
      {
        id: '00000000-0000-4000-8000-000000000404',
        name: 'Serving Preference',
        isRequired: false,
        minSelect: 0,
        maxSelect: 1,
        sortOrder: 1,
        options: [
          {
            id: '00000000-0000-4000-8000-000000000508',
            name: 'Warm in Oven',
            priceDeltaPaise: 0,
            isAvailable: true,
            sortOrder: 1,
          },
          {
            id: '00000000-0000-4000-8000-000000000509',
            name: 'Cultured Butter & Preserve',
            priceDeltaPaise: 4500,
            isAvailable: true,
            sortOrder: 2,
          },
        ],
      },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000306',
    categoryId: '00000000-0000-4000-8000-000000000202',
    categorySlug: 'placeholder-cold-brews-tea',
    categoryName: 'Cold Brews & Tea',
    name: 'Iced Espresso Tonic',
    slug: 'placeholder-espresso-tonic',
    description:
      'Double shot of house espresso pulled over chilled tonic water and ice, finished with dehydrated blood orange and a sprig of fresh rosemary.',
    basePricePaise: 24000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegan'],
    allergens: [],
    prepTimeMinutes: 4,
    isAvailable: true,
    isFeatured: true,
    sortOrder: 2,
    optionGroups: [],
  },
  {
    id: '00000000-0000-4000-8000-000000000307',
    categoryId: '00000000-0000-4000-8000-000000000203',
    categorySlug: 'placeholder-bakery-plates',
    categoryName: 'Bakery & Plates',
    name: 'Mushroom & Cheese Croissant',
    slug: 'placeholder-mushroom-cheese-croissant',
    description:
      'Flaky butter croissant filled with garlic-sautéed mushrooms, melted cheddar and mozzarella, and fresh thyme—pressed warm to order.',
    basePricePaise: 28000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegetarian'],
    allergens: ['gluten', 'milk'],
    prepTimeMinutes: 8,
    isAvailable: true,
    isFeatured: false,
    sortOrder: 2,
    optionGroups: [],
  },
  {
    id: '00000000-0000-4000-8000-000000000308',
    categoryId: '00000000-0000-4000-8000-000000000203',
    categorySlug: 'placeholder-bakery-plates',
    categoryName: 'Bakery & Plates',
    name: 'Avocado Sourdough Toast',
    slug: 'placeholder-avocado-sourdough-toast',
    description:
      'Thick-cut country sourdough topped with smashed avocado, crumbled feta, toasted seed dukkah, pickled red onions, microgreens, and cold-pressed olive oil.',
    basePricePaise: 36000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegetarian'],
    allergens: ['gluten', 'milk', 'sesame'],
    prepTimeMinutes: 10,
    isAvailable: true,
    isFeatured: true,
    sortOrder: 3,
    optionGroups: [],
  },
  {
    id: '00000000-0000-4000-8000-000000000309',
    categoryId: '00000000-0000-4000-8000-000000000203',
    categorySlug: 'placeholder-bakery-plates',
    categoryName: 'Bakery & Plates',
    name: 'Burnt Basque Cheesecake',
    slug: 'placeholder-basque-cheesecake',
    description:
      'Crustless Spanish-style cheesecake baked at high heat for a deeply caramelized top and custard-soft vanilla centre, served with house berry compote.',
    basePricePaise: 32000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegetarian'],
    allergens: ['milk', 'eggs'],
    prepTimeMinutes: 4,
    isAvailable: true,
    isFeatured: true,
    sortOrder: 4,
    optionGroups: [],
  },
  {
    id: '00000000-0000-4000-8000-000000000310',
    categoryId: '00000000-0000-4000-8000-000000000203',
    categorySlug: 'placeholder-bakery-plates',
    categoryName: 'Bakery & Plates',
    name: 'Saffron Pistachio Tres Leches',
    slug: 'placeholder-saffron-tres-leches',
    description:
      'Tender sponge cake soaked in saffron-infused three-milk blend, finished with lightly whipped cream, crushed pistachios, saffron strands, and dried rose petals.',
    basePricePaise: 29000,
    imageUrl: null,
    imageAlt: '',
    dietaryTags: ['vegetarian'],
    allergens: ['gluten', 'milk', 'eggs', 'nuts'],
    prepTimeMinutes: 4,
    isAvailable: true,
    isFeatured: false,
    sortOrder: 5,
    optionGroups: [],
  },
];

export const PROVISIONAL_MENU_CATALOG: MenuCatalogDto = {
  categories: [...PROVISIONAL_CATEGORIES],
  items: [...PROVISIONAL_ITEMS],
  availableDietaryTags: extractAvailableDietaryTags(PROVISIONAL_ITEMS),
  isProvisional: true,
};
