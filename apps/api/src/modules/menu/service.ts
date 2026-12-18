import type {
  MenuCatalogDto,
  MenuFilterQuery,
  MenuItemDto,
} from '@cafe/shared';
import { HttpError } from '../../lib/http-error.js';
import type { MenuRepository } from './repository.js';

export class MenuService {
  constructor(private readonly repository: MenuRepository) {}

  async getPublicCatalog(filters: MenuFilterQuery = {}): Promise<MenuCatalogDto> {
    return this.repository.getPublicCatalog(filters);
  }

  async getPublicItemBySlug(slug: string): Promise<MenuItemDto> {
    const item = await this.repository.getPublicItemBySlug(slug);
    if (!item) {
      throw new HttpError(404, 'NOT_FOUND', 'Menu item not found');
    }
    return item;
  }
}
