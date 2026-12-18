# Architecture — Locked V1 Stack & Domain Design

**Status:** V1 stack locked: **React (Vite) + Tailwind CSS**, **Node.js + Express**, and **Supabase (PostgreSQL) with Prisma**. *(Authoritative over older exploratory notes in `desc.md` and `ui.md`.)*

## Confirmed Stack
- **Frontend:** React (TypeScript, Vite) + Tailwind CSS for public discovery, ordering, reservations, and admin UI.
  - Design tokens (`#242820`, `#F1EBDD`, `#672F35`, `#B69A70`, `#DDD4C3`, `#393A32`, Cormorant Garamond + Manrope via self-hosted `@fontsource` packages) exposed via CSS custom properties and Tailwind theme variables.
  - Public SEO for key routes (`/`, `/menu`, `/about`, `/reserve`, `/contact`) is handled via route-aware document metadata, build-time static prerendering or Express HTML meta/JSON-LD injection, plus `/sitemap.xml` and `/robots.txt`.
- **Backend:** Standalone Node.js + Express (TypeScript) REST API (`/api/v1/...`), acting as the single backend authority for validation, pricing, bookings, auth, and persistence.
- **Database:** **Supabase (managed PostgreSQL) with Prisma** *(locked; no parallel MongoDB implementation)*.
  - Enforces relational integrity, integer paise accounting, and ACID transactions with row/advisory locking for concurrent reservation capacity checks.
- **Media:** Supabase Storage (or validated HTTPS media URLs from owner-approved storage); validate file MIME/magic bytes and size server-side before storing.
- **Hosting:** Decide before M8 between **same-origin** (Express serving `/api/v1/*` and built `apps/web/dist`) vs **split-origin** (CDN static host + Express API host). Same-origin is recommended for simpler cookies, CSRF, and Express HTML meta injection.
- **Realtime:** Deferred for V1. Admin order queue and customer order tracking use lightweight polling (e.g., 10–15s); Socket.IO/SSE deferred to V2+.
- **Payments:** V1 launches with **Pay at Counter / Pickup** only (`paymentMethod: PAY_AT_COUNTER`, `paymentStatus: UNPAID | PAID`). `Payment` entity is preserved for V2 online checkout.
- **Notifications:** Deferred for V1. Customers receive immediate on-screen confirmation and persistent tracking URLs/codes; email/WhatsApp/SMS deferred to V2+.

## Architecture Principles
- Prefer the simplest architecture that meets actual requirements.
- Keep business rules in server-side services (`modules/*/service.ts`), not React components or route handlers.
- Separate public endpoints from privileged admin operations with explicit RBAC middleware (`OWNER`, `STAFF`).
- Use clear backend domain modules: `public`, `auth`, `menu`, `orders`, `reservations`, `settings`, `media`, `audit`.
- Store timestamps consistently (UTC in storage; date/slot calculations evaluated in `CafeSettings.timezone`, e.g. `Asia/Kolkata`).
- Add indexes for real query patterns; avoid premature abstractions.
- Restrict CORS to the configured `FRONTEND_ORIGIN` with `credentials: true` (never wildcard `*` with credentials), and enforce `Origin` + CSRF protection on cookie-authenticated state-changing requests.

## Important Flows

### Order (Pickup & Dine-In, Pay at Counter V1)
1. Client sends `fulfilmentType` (`PICKUP | DINE_IN`), optional `tableLabel` (required when `DINE_IN`), item IDs, selected option IDs, quantities, and minimal guest contact (`customerName`, `customerPhone`, optional `notes`).
2. Server checks `CafeSettings` (`pickupEnabled` / `dineInEnabled`), `BusinessHours`, and `BlackoutDate.ordersBlocked` for current cafe time.
3. Server fetches authoritative item prices, option deltas, availability/archive flags, and tax configuration (`taxRateBps`, `pricesIncludeTax`) from PostgreSQL.
4. Server rejects archived/sold-out items and invalid option group min/max selections, then calculates `subtotalPaise`, `taxPaise`, and `totalPaise` in integer paise.
5. Inside a single Prisma transaction, create `Order` (`orderNumber`, unguessable `trackingToken`, `status: PENDING`, `paymentMethod: PAY_AT_COUNTER`, `paymentStatus: UNPAID`) and immutable `OrderItem` snapshots.
6. Return sanitized order confirmation and `trackingToken`; customer views live status at `/orders/track/:token` (masking raw phone numbers).
7. Staff update order status (`PENDING -> CONFIRMED -> PREPARING -> READY -> COMPLETED | CANCELLED`) and counter payment status (`UNPAID -> PAID`) via protected admin endpoints.

### Reservation (Slot-Based Capacity, Instant Confirmation V1)
1. Client requests `date` (`YYYY-MM-DD`) and `partySize`.
2. Server validates `partySize` against `1..CafeSettings.maxPartySize` and `date` against `bookingAdvanceDays`, `BusinessHours`, `BlackoutDate.reservationsBlocked`, and `minBookingNoticeMinutes`.
3. Server computes available slots using `slotIntervalMinutes` and sums active covers (`status IN ('CONFIRMED', 'SEATED')`) per `(reservationDate, slotTime)` against `maxCoversPerSlot`.
4. Client submits `date`, `slotTime`, `partySize`, `customerName`, `customerPhone`, optional `specialRequests`.
5. Inside a PostgreSQL transaction using an advisory lock (`pg_advisory_xact_lock` keyed on `(reservationDate, slotTime)`), server re-validates schedule/blackouts and remaining capacity, inserting `Reservation` (`status: CONFIRMED`, `confirmationCode`, `trackingToken`) only if `usedCovers + partySize <= maxCoversPerSlot`.
6. If capacity was taken concurrently, return `409 Conflict` with freshly computed alternative slots.
7. Customer can view or self-cancel (before `cancellationCutoffMinutes`) via `/reservations/track/:token` (`CONFIRMED -> CANCELLED`); staff can update statuses (`CONFIRMED`, `SEATED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`) or create walk-in bookings with RBAC and `AuditLog`.

## API Conventions
- Base prefix: `/api/v1`
- Validate all request payloads on the server with shared Zod schemas; return consistent JSON envelopes (`{ data, meta? }` / `{ error: { code, message, details? } }`).
- Paginate and filter admin lists (`orders`, `reservations`, `auditLogs`).
- Rate-limit login, public order submission, order/reservation tracking lookups, and reservation availability/creation endpoints.
- Never accept prices, totals, payment status, roles, or initial status from a public client.
