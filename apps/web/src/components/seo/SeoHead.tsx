import { buildSeoMetadata } from '@cafe/shared';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { usePublicSettings } from '../../app/public-settings-store';

function resolveClientSiteOrigin(): string {
  const configured = import.meta.env.VITE_SITE_URL;
  if (configured && configured.trim() !== '') {
    return configured.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string,
): void {
  let tag = document.head.querySelector<HTMLMetaElement>(
    `meta[${selectorAttr}="${attrValue}"]`,
  );
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(selectorAttr, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]',
  );
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function SeoHead() {
  const { pathname } = useLocation();
  const { settings } = usePublicSettings();

  useEffect(() => {
    const origin = resolveClientSiteOrigin();
    const meta = buildSeoMetadata(pathname, settings, origin);

    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'robots', meta.robots);
    upsertCanonicalLink(meta.canonicalUrl);

    upsertMetaTag('property', 'og:title', meta.title);
    upsertMetaTag('property', 'og:description', meta.description);
    upsertMetaTag('property', 'og:type', meta.ogType);
    upsertMetaTag('property', 'og:url', meta.canonicalUrl);
    upsertMetaTag('property', 'og:site_name', meta.siteName);
    upsertMetaTag('name', 'twitter:card', 'summary');
    upsertMetaTag('name', 'twitter:title', meta.title);
    upsertMetaTag('name', 'twitter:description', meta.description);

    const existingJsonLd = document.head.querySelectorAll(
      'script[type="application/ld+json"]',
    );
    existingJsonLd.forEach((node) => {
      node.remove();
    });

    for (const schema of meta.jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }
  }, [pathname, settings]);

  return null;
}
