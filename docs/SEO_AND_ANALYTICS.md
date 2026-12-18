# SEO, Local Discovery and Analytics

## Technical SEO (React + Vite + Node.js Architecture)
Because public pages are built with React (Vite) rather than Next.js, public discovery routes must still be fast, indexable, and semantically complete:
- Ensure public routes (`/`, `/menu`, `/about`, `/reserve`, `/contact`) ship real crawlable HTML/metadata:
  - Use build-time static prerendering for public marketing pages **or** serve the built SPA through Node/Express with route-specific `<title>`, `<meta name="description">`, Open Graph tags, canonical `<link>`, and JSON-LD injected server-side into `index.html`.
- Serve dynamic/up-to-date `/sitemap.xml` and `/robots.txt` (excluding `/admin/*`, `/orders/track/*`, and `/reservations/track/*` from indexing).
- Add descriptive headings (`h1`–`h3`) and useful page copy; avoid keyword stuffing.
- Optimize images (responsive `srcset`, modern formats WebP/AVIF, explicit width/height to prevent CLS, lazy loading below fold).
- Monitor Core Web Vitals and mobile usability.
- Add structured data (`Restaurant` / `CafeOrCoffeeShop` / `Menu`) only for accurate, visible, owner-confirmed business information. Validate before release.
- Do not fabricate ratings, reviews, price range, hours, or menu details.

## Local SEO
- Confirm the official business name, address, phone, and opening hours.
- Align website details with the cafe's Google Business Profile.
- Include clear directions, map link, and click-to-call (`tel:`).
- Ask the owner to manage and verify their own business listing.

## Analytics
Define events only after agreeing on privacy and measurement needs. Candidate events:
- `view_menu`, `view_item`, `add_to_cart`, `begin_checkout`, `order_submitted`
- `reservation_started`, `reservation_submitted`, `reservation_confirmed`
- Track operational outcomes only where data is reliable.
- Avoid sending phone numbers, names, addresses, or other personal data to analytics.
