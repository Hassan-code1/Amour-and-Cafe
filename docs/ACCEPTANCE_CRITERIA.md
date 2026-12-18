# Acceptance Criteria

## Public experience
- [ ] Site works cleanly at mobile (`375px`), tablet (`768px`), and desktop (`1440px`) widths with zero horizontal overflow.
- [ ] Navigation, customization modal, cart drawer, and forms are 100% keyboard-accessible with visible focus rings, `44px+` touch targets, and `aria-live` status/error announcements.
- [ ] Animations respect `prefers-reduced-motion` and never block ordering or booking.
- [ ] Menu items show owner-approved names, descriptions, prices, allergens/dietary tags, and availability (`[PLACEHOLDER]` markers clearly visible if pre-content).
- [ ] Sold-out/archived items cannot be added to cart or submitted at checkout (verified server-side).
- [ ] Cart quantity and totals remain consistent across navigation and refresh; server recalculates all prices/taxes authoritatively.
- [ ] Checkout supports `DINE_IN` (with table label) and `PICKUP`, explains `PAY_AT_COUNTER` settlement and charges clearly, and enforces open hours/blackouts.
- [ ] Reservation form validates inputs, reflects live server availability, handles `409` concurrency conflicts gracefully, and supports viewing/cancelling via tracking link (within cutoff).
- [ ] Confirmation states are unambiguous; errors provide clear recovery guidance.
- [ ] Contact, directions, and opening hours match `CafeSettings` / `BusinessHours`.

## Admin
- [ ] Unauthenticated requests to `/admin/*` APIs return `401` and UI redirects to `/admin/login`.
- [ ] `OWNER` vs `STAFF` roles are enforced server-side (`403` on unauthorized actions such as `STAFF` editing settings, pricing, staff accounts, or audit logs).
- [ ] Staff can filter, inspect, and update orders (status + counter payment) and reservations; updates reflect on public tracking and slot availability.
- [ ] Menu edits and availability toggles are validated server-side and reflected immediately on `/menu`.
- [ ] Sensitive admin mutations record sanitized `AuditLog` entries and handle errors safely.

## Engineering and launch
- [ ] No secrets in source control or client bundles; `.env` excluded from Git.
- [ ] Server validates price, availability, booking capacity (verified via parallel concurrency test), and order/reservation state transitions.
- [ ] Payment webhook verification and idempotency *(Deferred to V2 — V1 uses pay-at-counter only)*.
- [ ] `lint`, `typecheck`, unit/integration/concurrency tests, and production `build` all pass.
- [ ] Critical public + admin flows are browser-tested on mobile and desktop with zero unresolved console or 5xx network errors.
- [ ] Automated accessibility audit (e.g., axe-core) reports zero critical/serious violations; mobile/desktop Lighthouse performance and SEO checks pass agreed baselines.
- [ ] Sitemap, metadata, canonical URLs, and structured data (matching visible confirmed facts only) are validated.
- [ ] Database backup and restore procedure is documented and tested.
- [ ] Owner receives admin/how-to guide and service/domain ownership details.
