import type { PublicSettingsResponseDto } from '@cafe/shared';
import { Router } from 'express';
import type { PublicService } from './service.js';

export function createPublicRouter(options: {
  publicService: PublicService;
}): Router {
  const { publicService } = options;
  const router = Router();

  router.get('/settings', async (_req, res) => {
    const settings = await publicService.getPublicSettings();
    const payload: PublicSettingsResponseDto = {
      data: settings,
    };
    res.setHeader(
      'Cache-Control',
      'public, max-age=60, stale-while-revalidate=300',
    );
    res.status(200).json(payload);
  });

  return router;
}
