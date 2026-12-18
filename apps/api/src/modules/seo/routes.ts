import {
  buildRobotsTxt,
  buildSitemapXml,
  normalizeSiteOrigin,
} from '@cafe/shared';
import { Router } from 'express';
import type { ApiEnv } from '../../config/env.js';

export function resolvePublicSiteOrigin(env: ApiEnv): string {
  return normalizeSiteOrigin(env.PUBLIC_SITE_URL ?? env.FRONTEND_ORIGIN);
}

export function createSeoDiscoveryRouter(env: ApiEnv): Router {
  const router = Router();
  const siteOrigin = resolvePublicSiteOrigin(env);

  router.get('/robots.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(buildRobotsTxt(siteOrigin));
  });

  router.get('/sitemap.xml', (_req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(buildSitemapXml(siteOrigin));
  });

  return router;
}
