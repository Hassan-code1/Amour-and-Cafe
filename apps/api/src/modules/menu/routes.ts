import {
  MenuFilterQuerySchema,
  type MenuCatalogResponseDto,
  type MenuItemDetailResponseDto,
} from '@cafe/shared';
import { Router } from 'express';
import { HttpError } from '../../lib/http-error.js';
import type { MenuService } from './service.js';

export function createMenuRouter(options: {
  menuService: MenuService;
}): Router {
  const { menuService } = options;
  const router = Router();

  router.get('/', async (req, res) => {
    const parsed = MenuFilterQuerySchema.safeParse({
      category:
        typeof req.query.category === 'string' && req.query.category.trim() !== ''
          ? req.query.category
          : undefined,
      search:
        typeof req.query.search === 'string' && req.query.search.trim() !== ''
          ? req.query.search
          : undefined,
      dietary:
        typeof req.query.dietary === 'string' && req.query.dietary.trim() !== ''
          ? req.query.dietary
          : undefined,
    });

    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid menu filter query');
    }

    const catalog = await menuService.getPublicCatalog(parsed.data);
    const payload: MenuCatalogResponseDto = { data: catalog };

    res.setHeader(
      'Cache-Control',
      'public, max-age=30, stale-while-revalidate=120',
    );
    res.status(200).json(payload);
  });

  router.get('/:slug', async (req, res) => {
    const slug = req.params.slug.trim();
    if (!slug) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Menu item slug is required');
    }

    const item = await menuService.getPublicItemBySlug(slug);
    const payload: MenuItemDetailResponseDto = { data: item };

    res.setHeader(
      'Cache-Control',
      'public, max-age=30, stale-while-revalidate=120',
    );
    res.status(200).json(payload);
  });

  return router;
}
