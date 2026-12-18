# Implementation Plan

**Status:** Ready for final sign-off (**React + Vite + Tailwind CSS**, **Node.js + Express**, **Supabase PostgreSQL + Prisma**). Do not start application code or Milestone 0 until approved.

## Suggested Repository Structure (Monorepo — npm workspaces)
```text
cafe/
├── apps/
│   ├── web/                  # React + Vite + Tailwind CSS + TypeScript
│   │   ├── src/
│   │   │   ├── app/          # Router, ErrorBoundary, AuthProvider, CartProvider
│   │   │   ├── styles/       # tokens.css (Olive/Parchment vars), @fontsource fonts, index.css
│   │   │   ├── components/   # Reusable editorial & operational primitives (Button, Input, Modal, Drawer)
│   │   │   ├── layouts/      # PublicEditorialLayout, AdminOperationalLayout
│   │   │   ├── features/     # Domain modules: menu, cart, checkout, reservations, admin/*
│   │   │   ├── pages/        # Public (Home, Menu, Checkout, OrderTrack, Reserve, ReserveTrack, About, Contact, Policy) & Admin
│   │   │   └── lib/          # API client (credentials: include + CSRF), currency/date formatters
│   │   └── index.html
│   └── api/                  # Node.js + Express + TypeScript
│       ├── prisma/           # schema.prisma, migrations/, seed.ts
│       └── src/
│           ├── config/       # Env validation (Zod), CORS, cookie config, logger
│           ├── middleware/   # requireAuth, requireRole, validateRequest, rateLimiter, csrfOrigin, errorHandler
│           ├── modules/      # public, auth, menu, orders, reservations, settings, media, audit
│           ├── lib/          # db.ts (Prisma), password.ts (argon2), money.ts, time.ts, tokens.ts
│           └── app.ts / server.ts
├── packages/
│   └── shared/               # Shared Zod schemas, TypeScript DTOs, enums, money/slot constants
├── docs/
└── package.json
```

## Milestone Sequence (Dependency Order)

### Milestone 0 — Workspace & Foundation Setup
- **Goal:** Initialize `npm` workspaces (`apps/web`, `apps/api`, `packages/shared`), TypeScript/ESLint/Prettier/Vitest/Playwright tooling, Tailwind + provisional Olive/Parchment design tokens + self-hosted `@fontsource` fonts, and Express `/api/v1/health`.
- **Files/Modules:** Root `package.json`, `tsconfig.base.json`, `packages/shared`, `apps/web`, `apps/api`, `.env.example`.
- **Dependencies/Decisions:** Supabase PostgreSQL + Prisma locked.
- **Risks:** Env leaks, Vite/Express dev proxy cookie issues. Configure Vite `/api` proxy -> `localhost:4000` so dev behaves same-origin.
- **Verification & Acceptance:** `npm run lint`, `npm run typecheck`, `npm run build` exit `0`; `GET /api/v1/health` returns `200`; Playwright smoke check loads `/` at `375px` and `1440px` with zero console/network errors and active CSS variables.

### Milestone 1 — Database Schema, Migrations & Synthetic Seed
- **Goal:** Implement Prisma schema for Supabase PostgreSQL (`AdminUser`, `AdminSession`, `MenuCategory`, `MenuItem`, `MenuOptionGroup`, `MenuOption`, `Order`, `OrderItem`, `Payment`, `Reservation`, `BusinessHours`, `BlackoutDate`, `CafeSettings`, `AuditLog`), SQL `CHECK` constraints, indexes, and idempotent synthetic seed.
- **Files/Modules:** `apps/api/prisma/schema.prisma`, migrations, `apps/api/prisma/seed.ts`, `apps/api/src/lib/db.ts`.
- **Dependencies/Decisions:** Milestone 0; `CafeSettings` defaults configurable (`taxRateBps`, `pricesIncludeTax`, slot config).
- **Risks:** Float money arithmetic, accidental cascade deletion of order history. Enforce integer `*Paise` and `onDelete: SetNull` on `OrderItem.menuItemId`.
- **Verification & Acceptance:** Fresh `prisma migrate deploy` + `seed` passes twice idempotently; integration test confirms `OrderItem` snapshot survives `MenuItem` archive and `CHECK` constraints reject negative quantities/prices.

### Milestone 2 — Authentication, RBAC & Security Middleware
- **Goal:** Implement admin login/logout/session lookup (`OWNER`, `STAFF`), `argon2` password hashing, `AdminSession` HTTP-only cookies, `Origin` + CSRF protection, rate limiting, and `AuditLog` service.
- **Files/Modules:** `apps/api/src/modules/auth/*`, `apps/api/src/middleware/*`, `apps/api/src/modules/audit/*`.
- **Dependencies/Decisions:** Milestone 1; safe `OWNER` bootstrap script/env check for first launch.
- **Risks:** Privilege escalation, session fixation/non-revocation, brute-force login, PII in logs.
- **Verification & Acceptance:** Supertest suite passes 100%: valid login (`200`), bad password (`401`), inactive user (`403`), unauthenticated admin request (`401`), `STAFF` calling `OWNER` endpoint (`403`), revoked session rejected (`401`), login brute-force triggers `429`.

### Milestone 3 — Public Discovery Pages & SEO Shell
- **Goal:** Build responsive editorial public layout (Header, Mobile Drawer, Footer, Home, About, Contact/Visit, Opening Hours, Location & Directions, Policy placeholders) backed by `GET /api/v1/public/settings`, with explicit `[PLACEHOLDER]` markers for missing cafe assets/copy, build-time static prerendering + Express SSR metadata injection, plus `/sitemap.xml` and `/robots.txt`.
- **Files/Modules:**
  - `packages/shared/src/public.ts` (Zod schemas, DTOs, and provisional placeholder defaults for `GET /api/v1/public/settings`)
  - `apps/api/src/modules/public/*` (`GET /api/v1/public/settings` repository, service, router)
  - `apps/api/src/modules/seo/*` (`/robots.txt`, `/sitemap.xml`, route metadata/JSON-LD, optional same-origin `dist` HTML serving with server-side metadata injection)
  - `apps/web/src/app/*` (`PublicSettingsContext`, `Router`)
  - `apps/web/src/components/*` (Editorial UI primitives, `PhotoPlaceholder`, `SiteHeader`, `MobileNavDrawer`, `SiteFooter`, `SeoHead`)
  - `apps/web/src/layouts/PublicEditorialLayout.tsx`
  - `apps/web/src/pages/public/*` (`HomePage`, `AboutPage`, `ContactPage`, `OpeningHoursPage`, `LocationPage`, `PoliciesPage`, `NotFoundPage`)
  - `apps/web/src/entry-server.tsx` and `apps/web/scripts/prerender.mjs` (build-time static HTML prerendering for public SEO routes)
- **Dependencies/Decisions:** Milestone 0, Milestone 1; add `react-router-dom` to `apps/web` for accessible SPA routing (`BrowserRouter`) and build-time static prerendering (`StaticRouter`).
- **Risks:** Generic AI visual tropes, missing focus indicators, fabricated cafe claims, poor mobile wrapping, React hydration mismatch, or Helmet CSP conflicts with inline metadata scripts. Mitigate with strict Olive/Parchment tokens, honest `[PLACEHOLDER]` frames, JSON-only `<script type="application/json">` hydration state, and omitting `CafeOrCoffeeShop` JSON-LD while `isProvisional` is true.
- **Verification & Acceptance:** `lint`, `typecheck`, `test` (shared, API Supertest for `/api/v1/public/settings`, `/sitemap.xml`, `/robots.txt`, and web Vitest/RTL tests), and `build` (including prerender output verification) exit `0`; browser QA at `375px`, `768px`, `1440px` verifies zero horizontal overflow, keyboard-only Tab/Escape traversal with visible focus, and zero console/network errors.

### Milestone 4 — Dynamic Menu, Customization & Persistent Cart
- **Goal:** Public menu API (`GET /api/v1/menu`, `GET /api/v1/menu/:slug`) and responsive Menu UI with category tabs, search, dietary/allergen labels, item customization modal (min/max option validation, live price calculation), clear sold-out badges (disabled add), and `localStorage` cart drawer.
- **Files/Modules:** `apps/api/src/modules/menu/*`, `apps/web/src/features/menu/*`, `apps/web/src/features/cart/*`, `apps/web/src/pages/public/MenuPage.tsx`.
- **Dependencies/Decisions:** Milestone 1, Milestone 3.
- **Risks:** Client cart holding stale prices or sold-out items; inaccessible modal focus trapping.
- **Verification & Acceptance:** Unit tests verify option min/max validation and cart totals; API tests verify category/search/dietary filters and that archived items are excluded while sold-out items remain visible with `isAvailable: false`; browser QA verifies customization, page-refresh cart persistence, and Escape/focus-trap behavior.

### Milestone 5 — Guest Checkout, Order Persistence & Tracking
- **Goal:** Implement `POST /api/v1/orders` (`PICKUP` & `DINE_IN`, optional/required `tableLabel`, `PAY_AT_COUNTER`), open-hours & blackout checks, server-authoritative integer-paise calculation & `OrderItem` snapshots, `GET /api/v1/orders/track/:token` (masked phone), Checkout UI, and `/orders/track/:token` polling page.
- **Files/Modules:** `apps/api/src/modules/orders/*`, `apps/web/src/features/checkout/*`, `apps/web/src/pages/public/CheckoutPage.tsx`, `OrderTrackPage.tsx`.
- **Dependencies/Decisions:** Milestone 4; confirm dine-in table label input mode (free-text vs predefined/QR).
- **Risks:** Client tampering with prices/totals/status, ordering during blackout or sold-out race condition, PII leakage via tracking token.
- **Verification & Acceptance:** API tests prove client-supplied prices/totals/status are ignored, sold-out/disabled-fulfilment/blackout orders fail with `400`/`409`, valid orders persist exact paise totals and snapshots, and tracking omits raw phone numbers; browser QA completes both `PICKUP` and `DINE_IN` checkouts end-to-end.

### Milestone 6 — Slot-Based Table Reservations & Concurrency Guard
- **Goal:** Implement server availability calculation (`GET /api/v1/reservations/availability`), advisory-locked transactional booking (`POST /api/v1/reservations`), self-service lookup & cancellation (`GET / POST /api/v1/reservations/track/:token(/cancel)`), and multi-step `/reserve` + `/reservations/track/:token` UI.
- **Files/Modules:** `apps/api/src/modules/reservations/*`, `apps/web/src/features/reservations/*`, `apps/web/src/pages/public/ReservePage.tsx`, `ReserveTrackPage.tsx`.
- **Dependencies/Decisions:** Milestone 1, Milestone 3.
- **Risks:** Double-booking under concurrent requests, timezone boundary drift (`UTC` vs `CafeSettings.timezone`), blackout/cutoff bypass.
- **Verification & Acceptance:** Automated concurrency test fires 10 simultaneous `POST /reservations` requests for a slot with 4 remaining covers (party size 2 each) and asserts exactly 2 succeed (`201`) and 8 receive `409 Conflict` with fresh alternatives; boundary tests cover closed days, blackouts, cutoff notice, and cancellation cutoff; browser QA books and cancels cleanly.

### Milestone 7 — Admin Dashboard & Operations
- **Goal:** Build operational `/admin/*` UI (Manrope, high-scanability tables/filters) and admin APIs: Login, Overview KPIs, Order Queue (12s polling + status/payment updates), Reservation Manager (date/slot view, walk-in creation, status updates), Menu/Category/Option CRUD + quick sold-out toggle (`STAFF`), Business Settings/Hours/Blackouts (`OWNER`), Staff management (`OWNER`), and Audit Log viewer (`OWNER`).
- **Files/Modules:** `apps/api/src/modules/orders|reservations|menu|settings|auth|media|audit/*`, `apps/web/src/pages/admin/*`, `apps/web/src/features/admin/*`.
- **Dependencies/Decisions:** Milestones 2, 4, 5, 6; confirm Supabase Storage upload vs URL entry for menu photos.
- **Risks:** Unauthenticated/unauthorized admin mutations, stale order queue, missing audit entries on sensitive actions.
- **Verification & Acceptance:** RBAC integration matrix verifies `401` (anon) and `403` (`STAFF` on `OWNER` routes) across every admin endpoint; browser QA proves login, live order status change updating `/orders/track/:token`, menu sold-out toggle disabling add-to-cart on `/menu`, and reservation cancellation freeing slot covers.

### Milestone 8 — Hardening, SEO, Accessibility & Launch Readiness
- **Goal:** Configure `helmet` security headers, finalize hosting topology (same-origin Express SPA + meta/JSON-LD injection or build-time prerender), verify dynamic `/sitemap.xml` & `/robots.txt`, run full E2E + Lighthouse + accessibility sweep, document & test Supabase backup/restore, and prepare owner handover guide.
- **Files/Modules:** `apps/api/src/app.ts`, SEO meta/sitemap helpers, Playwright E2E suite, `docs/` operational runbooks.
- **Dependencies/Decisions:** Milestones 0–7 + real client cafe identity, menu, policies, and photography.
- **Risks:** Shipping `[PLACEHOLDER]` copy/assets to production, unverified backups, failing mobile Core Web Vitals.
- **Verification & Acceptance:** Full test suite (unit + integration + concurrency + Playwright E2E on mobile & desktop) passes; zero axe-core critical/serious issues; Lighthouse mobile & desktop SEO >= 90 and Accessibility >= 95; backup/restore dry run verified; every item in `docs/ACCEPTANCE_CRITERIA.md` and `docs/SECURITY.md` signed off.
