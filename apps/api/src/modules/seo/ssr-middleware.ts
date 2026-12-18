import {
  buildSeoMetadata,
  escapeHtml,
  normalizePathname,
  PUBLIC_INDEXABLE_ROUTES,
  serializeJsonForScriptTag,
  type PublicCafeSettingsDto,
} from '@cafe/shared';
import express, { Router } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import type { ApiEnv } from '../../config/env.js';
import type { PublicService } from '../public/service.js';
import { resolvePublicSiteOrigin } from './routes.js';

const INDEXABLE_PATH_SET = new Set(
  PUBLIC_INDEXABLE_ROUTES.map((route) => route.path),
);

export function renderSeoHeadTags(
  pathname: string,
  settings: PublicCafeSettingsDto,
  siteOrigin: string,
): string {
  const meta = buildSeoMetadata(pathname, settings, siteOrigin);

  const jsonLdScripts = meta.jsonLd
    .map(
      (schema) =>
        `<script type="application/ld+json">${serializeJsonForScriptTag(schema)}</script>`,
    )
    .join('\n    ');

  const settingsScript = `<script id="cafe-initial-settings" type="application/json">${serializeJsonForScriptTag(settings)}</script>`;

  return [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${meta.robots}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(meta.siteName)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    settingsScript,
    jsonLdScripts,
  ]
    .filter(Boolean)
    .join('\n    ');
}

export function injectSeoMetadataIntoHtml(
  htmlTemplate: string,
  pathname: string,
  settings: PublicCafeSettingsDto,
  siteOrigin: string,
): string {
  const headBlock = renderSeoHeadTags(pathname, settings, siteOrigin);

  if (htmlTemplate.includes('<!--app-head-->')) {
    return htmlTemplate
      .replace(/<title>[\s\S]*?<\/title>/i, '')
      .replace('<!--app-head-->', headBlock);
  }

  return htmlTemplate
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace('</head>', `    ${headBlock}\n  </head>`);
}

function resolveRouteHtmlFile(webDistDir: string, pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (normalized !== '/') {
    const cleanSegment = normalized.replace(/^\/+/, '');
    const routeHtmlPath = resolve(webDistDir, cleanSegment, 'index.html');
    if (
      routeHtmlPath.startsWith(resolve(webDistDir)) &&
      existsSync(routeHtmlPath)
    ) {
      return routeHtmlPath;
    }
  }
  return resolve(webDistDir, 'index.html');
}

export function createWebDistRouter(options: {
  webDistDir: string;
  publicService: PublicService;
  env: ApiEnv;
}): Router {
  const { webDistDir, publicService, env } = options;
  const router = Router();
  const siteOrigin = resolvePublicSiteOrigin(env);
  const resolvedDistDir = resolve(webDistDir);

  router.use(
    express.static(resolvedDistDir, {
      index: false,
      redirect: false,
      maxAge: '1h',
    }),
  );

  router.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    if (
      req.path.startsWith('/api/') ||
      req.path === '/api' ||
      req.path === '/sitemap.xml' ||
      req.path === '/robots.txt'
    ) {
      next();
      return;
    }

    // Missing static asset files should 404 instead of returning HTML.
    if (extname(req.path) !== '') {
      next();
      return;
    }

    const htmlPath = resolveRouteHtmlFile(resolvedDistDir, req.path);
    if (!existsSync(htmlPath)) {
      next();
      return;
    }

    const template = readFileSync(htmlPath, 'utf8');
    publicService
      .getPublicSettings()
      .then((settings) => {
        const normalized = normalizePathname(req.path);
        const isKnownPublicRoute = INDEXABLE_PATH_SET.has(normalized);
        const statusCode = isKnownPublicRoute ? 200 : 404;

        const renderedHtml = injectSeoMetadataIntoHtml(
          template,
          normalized,
          settings,
          siteOrigin,
        );

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(statusCode).send(renderedHtml);
      })
      .catch(next);
  });

  return router;
}
