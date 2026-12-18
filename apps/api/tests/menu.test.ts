import {
  ApiErrorResponseSchema,
  MenuCatalogResponseSchema,
  MenuItemDetailResponseSchema,
  PROVISIONAL_MENU_CATALOG,
  extractAvailableDietaryTags,
  filterMenuItems,
  type MenuCatalogDto,
  type MenuFilterQuery,
  type MenuItemDto,
} from '@cafe/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import type { MenuRepository } from '../src/modules/menu/repository.js';

class StubMenuRepository implements MenuRepository {
  constructor(private readonly items: MenuItemDto[]) {}

  getPublicCatalog(filters: MenuFilterQuery = {}): Promise<MenuCatalogDto> {
    const activeItems = this.items;
    return Promise.resolve({
      categories: PROVISIONAL_MENU_CATALOG.categories,
      items: filterMenuItems(activeItems, filters),
      availableDietaryTags: extractAvailableDietaryTags(activeItems),
      isProvisional: false,
    });
  }

  getPublicItemBySlug(slug: string): Promise<MenuItemDto | null> {
    return Promise.resolve(
      this.items.find((item) => item.slug === slug) ?? null,
    );
  }
}

describe('public menu API (/api/v1/menu)', () => {
  it('returns active categories, active and sold-out items, and owner-provided dietary tags', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const res = await request(app).get('/api/v1/menu');
    expect(res.status).toBe(200);

    const parsed = MenuCatalogResponseSchema.safeParse(res.body);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const { categories, items, availableDietaryTags } = parsed.data.data;
    expect(categories.length).toBeGreaterThanOrEqual(3);
    expect(items.some((item) => !item.isAvailable)).toBe(true);
    expect(items.some((item) => item.isAvailable)).toBe(true);
    expect(
      items.some((item) => item.slug === 'placeholder-archived-tart'),
    ).toBe(false);
    expect(availableDietaryTags).toEqual(['vegan', 'vegetarian']);
  });

  it('filters menu items by category, search query, and verified dietary tag', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const byCategory = await request(app).get(
      '/api/v1/menu?category=placeholder-bakery-plates',
    );
    expect(byCategory.status).toBe(200);
    const parsedCategory = MenuCatalogResponseSchema.parse(byCategory.body);
    expect(parsedCategory.data.items).toHaveLength(1);
    expect(parsedCategory.data.items[0]?.slug).toBe('placeholder-butter-croissant');
    // availableDietaryTags reflects full active catalog so filter chips stay visible
    expect(parsedCategory.data.availableDietaryTags).toEqual(['vegan', 'vegetarian']);

    const bySearch = await request(app).get('/api/v1/menu?search=pour');
    expect(bySearch.status).toBe(200);
    const parsedSearch = MenuCatalogResponseSchema.parse(bySearch.body);
    expect(parsedSearch.data.items).toHaveLength(1);
    expect(parsedSearch.data.items[0]?.slug).toBe('placeholder-pour-over');

    const byDietary = await request(app).get('/api/v1/menu?dietary=vegan');
    expect(byDietary.status).toBe(200);
    const parsedDietary = MenuCatalogResponseSchema.parse(byDietary.body);
    expect(parsedDietary.data.items.every((item) => item.dietaryTags.includes('vegan'))).toBe(
      true,
    );
    expect(parsedDietary.data.items).toHaveLength(2);
  });

  it('fetches individual item by slug including sold-out items, and returns 404 for archived/unknown slugs', async () => {
    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env);

    const activeRes = await request(app).get('/api/v1/menu/placeholder-house-latte');
    expect(activeRes.status).toBe(200);
    const parsedActive = MenuItemDetailResponseSchema.parse(activeRes.body);
    expect(parsedActive.data.optionGroups).toHaveLength(3);

    const soldOutRes = await request(app).get('/api/v1/menu/placeholder-cold-brew');
    expect(soldOutRes.status).toBe(200);
    const parsedSoldOut = MenuItemDetailResponseSchema.parse(soldOutRes.body);
    expect(parsedSoldOut.data.isAvailable).toBe(false);

    const missingRes = await request(app).get('/api/v1/menu/placeholder-archived-tart');
    expect(missingRes.status).toBe(404);
    const parsedError = ApiErrorResponseSchema.parse(missingRes.body);
    expect(parsedError.error.code).toBe('NOT_FOUND');
  });

  it('reflects updated prices and availability from repository without trusting client', async () => {
    const baseLatte = PROVISIONAL_MENU_CATALOG.items[0];
    expect(baseLatte).toBeDefined();
    if (!baseLatte) return;

    const updatedLatte: MenuItemDto = {
      ...baseLatte,
      basePricePaise: 29000,
      isAvailable: false,
    };

    const env = parseEnv({ NODE_ENV: 'test' });
    const app = createApp(env, {
      menuRepository: new StubMenuRepository([updatedLatte]),
    });

    const res = await request(app).get('/api/v1/menu');
    expect(res.status).toBe(200);
    const parsed = MenuCatalogResponseSchema.parse(res.body);
    expect(parsed.data.items[0]?.basePricePaise).toBe(29000);
    expect(parsed.data.items[0]?.isAvailable).toBe(false);
    expect(parsed.data.availableDietaryTags).toEqual(['vegetarian']);
  });
});
