import {
  DAY_OF_WEEK_LABELS,
  type PublicCafeSettingsDto,
} from './public.js';

export interface PublicRouteDescriptor {
  path: string;
  label: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const PUBLIC_INDEXABLE_ROUTES: readonly PublicRouteDescriptor[] = [
  { path: '/', label: 'Home', changefreq: 'weekly', priority: '1.0' },
  { path: '/menu', label: 'Menu', changefreq: 'weekly', priority: '0.9' },
  {
    path: '/reserve',
    label: 'Reservations',
    changefreq: 'weekly',
    priority: '0.9',
  },
  { path: '/about', label: 'About', changefreq: 'monthly', priority: '0.8' },
  {
    path: '/hours',
    label: 'Opening Hours',
    changefreq: 'weekly',
    priority: '0.8',
  },
  {
    path: '/location',
    label: 'Location & Directions',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/contact',
    label: 'Contact & Visit',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/policies',
    label: 'Policies & Legal',
    changefreq: 'monthly',
    priority: '0.4',
  },
];

export const NON_INDEXABLE_PREFIXES: readonly string[] = [
  '/admin',
  '/checkout',
  '/track',
  '/orders/track',
  '/reservations/track',
];

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, nofollow';
  ogType: 'website' | 'article';
  siteName: string;
  jsonLd: Array<Record<string, unknown>>;
}

export function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split('?')[0]?.split('#')[0] ?? '/';
  if (withoutQuery === '' || withoutQuery === '/') {
    return '/';
  }
  const trimmed = withoutQuery.replace(/\/+$/, '');
  if (trimmed === '/privacy') {
    return '/policies';
  }
  return trimmed || '/';
}

export function normalizeSiteOrigin(origin: string): string {
  return origin.replace(/\/+$/, '');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function serializeJsonForScriptTag(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildCafeStructuredData(
  settings: PublicCafeSettingsDto,
  origin: string,
): Record<string, unknown> {
  const openHoursSpecs = settings.businessHours
    .filter((entry) => entry.isOpen)
    .map((entry) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: `https://schema.org/${DAY_OF_WEEK_LABELS[entry.dayOfWeek] ?? 'Monday'}`,
      opens: entry.openTime,
      closes: entry.closeTime,
    }));

  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CafeOrCoffeeShop',
    name: settings.cafeName,
    description: settings.tagline,
    url: origin,
    telephone: settings.phone,
    email: settings.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
    },
    openingHoursSpecification: openHoursSpecs,
  };

  if (settings.mapUrl) {
    data.hasMap = settings.mapUrl;
  }

  return data;
}

export function buildSeoMetadata(
  rawPathname: string,
  settings: PublicCafeSettingsDto,
  rawOrigin: string,
): SeoMetadata {
  const pathname = normalizePathname(rawPathname);
  const origin = normalizeSiteOrigin(rawOrigin);
  const brand = settings.cafeName;

  const isNonIndexable = NON_INDEXABLE_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );

  const routeMetaMap: Record<
    string,
    { title: string; description: string; label: string }
  > = {
    '/': {
      title: `${brand} — ${settings.tagline}`,
      description: `${brand}: ${settings.tagline}. Browse the menu, reserve a table, or order for counter pickup.`,
      label: 'Home',
    },
    '/menu': {
      title: `Menu — ${brand}`,
      description: `Browse espresso, cold brews, and bakery selections at ${brand}, customize your cup, and order for dine-in or counter pickup.`,
      label: 'Menu',
    },
    '/reserve': {
      title: `Reserve a Table — ${brand}`,
      description: `Check live seating availability and reserve a table at ${brand}.`,
      label: 'Reservations',
    },
    '/about': {
      title: `About & Story — ${brand}`,
      description: `Read the story, coffee bar ethos, and neighbourhood hospitality behind ${brand}.`,
      label: 'About',
    },
    '/hours': {
      title: `Opening Hours & Schedule — ${brand}`,
      description: `Weekly opening hours, timezone (${settings.timezone}), and upcoming holiday notices for ${brand}.`,
      label: 'Opening Hours',
    },
    '/location': {
      title: `Location & Directions — ${brand}`,
      description: `Find ${brand} at ${settings.address}, along with directions and arrival notes.`,
      label: 'Location & Directions',
    },
    '/contact': {
      title: `Contact & Visit — ${brand}`,
      description: `Visit or reach ${brand} for table bookings, pickup questions, and daily hours.`,
      label: 'Contact & Visit',
    },
    '/policies': {
      title: `Policies & House Terms — ${brand}`,
      description: `Privacy notice, reservation cancellation terms, counter settlement, and allergen guidance for ${brand}.`,
      label: 'Policies & Terms',
    },
  };

  const matched = routeMetaMap[pathname];

  if (!matched || isNonIndexable) {
    const canonicalUrl = `${origin}${pathname}`;
    let nonIndexableTitle = brand;
    if (pathname.startsWith('/track')) {
      nonIndexableTitle = `Track or Cancel Booking — ${brand}`;
    } else if (pathname.startsWith('/checkout')) {
      nonIndexableTitle = `Checkout — ${brand}`;
    } else if (pathname.startsWith('/orders/track')) {
      nonIndexableTitle = `Order Tracking — ${brand}`;
    } else if (pathname.startsWith('/reservations/track')) {
      nonIndexableTitle = `Reservation Details — ${brand}`;
    } else if (pathname.startsWith('/admin')) {
      nonIndexableTitle = `Staff Console — ${brand}`;
    }
    return {
      title: isNonIndexable
        ? nonIndexableTitle
        : `Page Not Found — ${brand}`,
      description: isNonIndexable
        ? `${brand} operational and tracking pages.`
        : `The requested page could not be found on ${brand}.`,
      canonicalUrl,
      robots: 'noindex, nofollow',
      ogType: 'website',
      siteName: brand,
      jsonLd: [],
    };
  }

  const canonicalUrl = pathname === '/' ? `${origin}/` : `${origin}${pathname}`;
  const jsonLd: Array<Record<string, unknown>> = [];

  if (pathname === '/') {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: brand,
      url: `${origin}/`,
    });
  } else {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: matched.title,
      description: matched.description,
      url: canonicalUrl,
    });
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: matched.label,
          item: canonicalUrl,
        },
      ],
    });
  }

  // Emit CafeOrCoffeeShop structured data only for owner-confirmed, non-placeholder data.
  if (!settings.isProvisional && (pathname === '/' || pathname === '/contact' || pathname === '/location' || pathname === '/hours')) {
    jsonLd.push(buildCafeStructuredData(settings, `${origin}/`));
  }

  return {
    title: matched.title,
    description: matched.description,
    canonicalUrl,
    robots: 'index, follow',
    ogType: 'website',
    siteName: brand,
    jsonLd,
  };
}

export function buildSitemapXml(
  rawOrigin: string,
  lastmodDate: string = new Date().toISOString().slice(0, 10),
): string {
  const origin = normalizeSiteOrigin(rawOrigin);
  const urlEntries = PUBLIC_INDEXABLE_ROUTES.map((route) => {
    const loc = route.path === '/' ? `${origin}/` : `${origin}${route.path}`;
    return [
      '  <url>',
      `    <loc>${escapeHtml(loc)}</loc>`,
      `    <lastmod>${escapeHtml(lastmodDate)}</lastmod>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      '  </url>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlEntries,
    '</urlset>',
    '',
  ].join('\n');
}

export function buildRobotsTxt(rawOrigin: string): string {
  const origin = normalizeSiteOrigin(rawOrigin);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /orders/track/',
    'Disallow: /reservations/track/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}
