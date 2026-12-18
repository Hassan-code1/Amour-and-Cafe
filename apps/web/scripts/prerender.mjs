import {
  buildRobotsTxt,
  buildSitemapXml,
  PROVISIONAL_PUBLIC_SETTINGS,
  PUBLIC_INDEXABLE_ROUTES,
} from '@cafe/shared';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(__dirname, '..');
const distDir = resolve(webRoot, 'dist');
const distSsrDir = resolve(webRoot, 'dist-ssr');

const siteOrigin = (
  process.env.VITE_SITE_URL ||
  process.env.PUBLIC_SITE_URL ||
  'http://localhost:5173'
).replace(/\/+$/, '');

async function runPrerender() {
  const templateHtml = readFileSync(resolve(distDir, 'index.html'), 'utf8');
  const ssrEntryUrl = pathToFileURL(resolve(distSsrDir, 'entry-server.js')).href;
  const ssrModule = await import(ssrEntryUrl);

  for (const route of PUBLIC_INDEXABLE_ROUTES) {
    const { appHtml, headHtml } = ssrModule.renderRoute(
      route.path,
      siteOrigin,
      PROVISIONAL_PUBLIC_SETTINGS,
    );

    const html = templateHtml
      .replace(/<title>[\s\S]*?<\/title>/i, '')
      .replace('<!--app-head-->', headHtml)
      .replace('<!--app-html-->', appHtml);

    if (route.path === '/') {
      writeFileSync(resolve(distDir, 'index.html'), html, 'utf8');
    } else {
      const targetDir = resolve(distDir, route.path.replace(/^\/+/, ''));
      mkdirSync(targetDir, { recursive: true });
      writeFileSync(resolve(targetDir, 'index.html'), html, 'utf8');
    }
  }

  writeFileSync(resolve(distDir, 'sitemap.xml'), buildSitemapXml(siteOrigin), 'utf8');
  writeFileSync(resolve(distDir, 'robots.txt'), buildRobotsTxt(siteOrigin), 'utf8');

  rmSync(distSsrDir, { recursive: true, force: true });
  console.log(
    `Prerendered ${String(PUBLIC_INDEXABLE_ROUTES.length)} public routes, sitemap.xml, and robots.txt to dist/.`,
  );
}

runPrerender().catch((error) => {
  console.error('Prerender failed:', error);
  process.exit(1);
});
