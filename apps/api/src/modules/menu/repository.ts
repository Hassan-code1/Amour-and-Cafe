import {
  extractAvailableDietaryTags,
  filterMenuItems,
  PROVISIONAL_MENU_CATALOG,
  type MenuCatalogDto,
  type MenuCategoryDto,
  type MenuFilterQuery,
  type MenuItemDto,
} from '@cafe/shared';
import type { PrismaClient } from '@prisma/client';

export interface MenuRepository {
  getPublicCatalog(filters?: MenuFilterQuery): Promise<MenuCatalogDto>;
  getPublicItemBySlug(slug: string): Promise<MenuItemDto | null>;
}

export class ProvisionalMenuRepository implements MenuRepository {
  getPublicCatalog(filters: MenuFilterQuery = {}): Promise<MenuCatalogDto> {
    const filteredItems = filterMenuItems(PROVISIONAL_MENU_CATALOG.items, filters);
    return Promise.resolve({
      categories: PROVISIONAL_MENU_CATALOG.categories.map((cat) => ({ ...cat })),
      items: filteredItems.map((item) => ({
        ...item,
        dietaryTags: [...item.dietaryTags],
        allergens: [...item.allergens],
        optionGroups: item.optionGroups.map((group) => ({
          ...group,
          options: group.options.map((opt) => ({ ...opt })),
        })),
      })),
      availableDietaryTags: [...PROVISIONAL_MENU_CATALOG.availableDietaryTags],
      isProvisional: PROVISIONAL_MENU_CATALOG.isProvisional,
    });
  }

  getPublicItemBySlug(slug: string): Promise<MenuItemDto | null> {
    const match = PROVISIONAL_MENU_CATALOG.items.find(
      (item) => item.slug === slug,
    );
    return Promise.resolve(match ? { ...match } : null);
  }
}

export class PrismaMenuRepository implements MenuRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getPublicCatalog(
    filters: MenuFilterQuery = {},
  ): Promise<MenuCatalogDto> {
    const [categoryRows, itemRows] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: {
          isArchived: false,
          category: { isActive: true },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          category: true,
          optionGroups: {
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            include: {
              options: {
                orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
              },
            },
          },
        },
      }),
    ]);

    const categories: MenuCategoryDto[] = categoryRows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      sortOrder: row.sortOrder,
    }));

    const allItems: MenuItemDto[] = itemRows.map((row) => ({
      id: row.id,
      categoryId: row.categoryId,
      categorySlug: row.category.slug,
      categoryName: row.category.name,
      name: row.name,
      slug: row.slug,
      description: row.description,
      basePricePaise: row.basePricePaise,
      imageUrl: row.imageUrl,
      imageAlt: row.imageAlt,
      dietaryTags: [...row.dietaryTags],
      allergens: [...row.allergens],
      prepTimeMinutes: row.prepTimeMinutes,
      isAvailable: row.isAvailable,
      isFeatured: row.isFeatured,
      sortOrder: row.sortOrder,
      optionGroups: row.optionGroups.map((group) => ({
        id: group.id,
        name: group.name,
        isRequired: group.isRequired,
        minSelect: group.minSelect,
        maxSelect: group.maxSelect,
        sortOrder: group.sortOrder,
        options: group.options.map((opt) => ({
          id: opt.id,
          name: opt.name,
          priceDeltaPaise: opt.priceDeltaPaise,
          isAvailable: opt.isAvailable,
          sortOrder: opt.sortOrder,
        })),
      })),
    }));

    const availableDietaryTags = extractAvailableDietaryTags(allItems);
    const items = filterMenuItems(allItems, filters);
    const isProvisional =
      categories.some((cat) => cat.name.includes('[PLACEHOLDER]')) ||
      allItems.some((item) => item.name.includes('[PLACEHOLDER]'));

    return {
      categories,
      items,
      availableDietaryTags,
      isProvisional,
    };
  }

  async getPublicItemBySlug(slug: string): Promise<MenuItemDto | null> {
    const row = await this.prisma.menuItem.findFirst({
      where: {
        slug,
        isArchived: false,
        category: { isActive: true },
      },
      include: {
        category: true,
        optionGroups: {
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: {
            options: {
              orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            },
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      categoryId: row.categoryId,
      categorySlug: row.category.slug,
      categoryName: row.category.name,
      name: row.name,
      slug: row.slug,
      description: row.description,
      basePricePaise: row.basePricePaise,
      imageUrl: row.imageUrl,
      imageAlt: row.imageAlt,
      dietaryTags: [...row.dietaryTags],
      allergens: [...row.allergens],
      prepTimeMinutes: row.prepTimeMinutes,
      isAvailable: row.isAvailable,
      isFeatured: row.isFeatured,
      sortOrder: row.sortOrder,
      optionGroups: row.optionGroups.map((group) => ({
        id: group.id,
        name: group.name,
        isRequired: group.isRequired,
        minSelect: group.minSelect,
        maxSelect: group.maxSelect,
        sortOrder: group.sortOrder,
        options: group.options.map((opt) => ({
          id: opt.id,
          name: opt.name,
          priceDeltaPaise: opt.priceDeltaPaise,
          isAvailable: opt.isAvailable,
          sortOrder: opt.sortOrder,
        })),
      })),
    };
  }
}
