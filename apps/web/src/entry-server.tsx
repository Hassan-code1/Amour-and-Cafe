import {
  buildSeoMetadata,
  escapeHtml,
  PROVISIONAL_PUBLIC_SETTINGS,
  serializeJsonForScriptTag,
  type PublicCafeSettingsDto,
} from '@cafe/shared';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { AppShell } from './App';

export interface PrerenderResult {
  appHtml: string;
  headHtml: string;
}

export function renderRoute(
  url: string,
  siteOrigin: string,
  settings: PublicCafeSettingsDto = PROVISIONAL_PUBLIC_SETTINGS,
): PrerenderResult {
  const appHtml = renderToString(
    <StaticRouter location={url}>
      <AppShell initialSettings={settings} disableClientFetch />
    </StaticRouter>,
  );

  const meta = buildSeoMetadata(url, settings, siteOrigin);
  const jsonLdScripts = meta.jsonLd
    .map(
      (schema) =>
        `<script type="application/ld+json">${serializeJsonForScriptTag(schema)}</script>`,
    )
    .join('\n    ');

  const initialSettingsScript = `<script id="cafe-initial-settings" type="application/json">${serializeJsonForScriptTag(settings)}</script>`;

  const headHtml = [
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
    initialSettingsScript,
    jsonLdScripts,
  ]
    .filter(Boolean)
    .join('\n    ');

  return { appHtml, headHtml };
}
