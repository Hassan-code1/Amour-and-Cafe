import type { PublicCafeSettingsDto } from '@cafe/shared';
import type { PublicRepository } from './repository.js';

export class PublicService {
  constructor(
    private readonly repository: PublicRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getPublicSettings(): Promise<PublicCafeSettingsDto> {
    return this.repository.getPublicSettings(this.now());
  }
}
