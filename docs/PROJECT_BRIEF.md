# Project Brief — Cafe Digital Platform

**Status:** Core V1 product flows confirmed; cafe-specific identity, menu content, and policies still pending client input (see `docs/OPEN_DECISIONS.md`).

## Goal
Create a polished, mobile-first cafe website that turns visitors into menu viewers, dine-in/pickup orders, and table reservations, while giving staff a practical admin interface to operate the business daily.

## Audiences
- New visitors discovering the cafe and checking its location, hours, atmosphere, and menu.
- Returning customers placing a pickup/dine-in order or reserving a table.
- Staff (`OWNER`, `STAFF`) managing orders, reservations, menu availability, and operating hours.

## Public website — V1 scope
- Home: brand introduction, hero, featured menu items, story, location/hours, calls to action (using provisional Olive/Parchment editorial design + explicit placeholders until real assets arrive).
- Menu: categories, search/dietary filters, item details, variants/add-ons, prices, allergen/dietary info supplied by the cafe, clear sold-out handling.
- Cart & guest checkout: customer name and mobile number; **Dine-in / table ordering** and **Counter / takeaway pickup**; **Pay at counter / pickup** for V1; clear fulfilment and charge breakdown.
- Order confirmation & on-screen tracking via tracking token/reference.
- Table reservation: party size, date, server-calculated slot availability, contact details, instant transactional confirmation, reference code, and tracking/self-cancellation link (within cutoff).
- About/story, contact/location, privacy and policy pages (placeholder copy clearly marked until client supplies legal details).
- Responsive layout, accessible keyboard navigation, and technical/local SEO.

## Admin — V1 scope
- Secure email/password sign-in with HTTP-only session cookies and server-enforced RBAC (`OWNER`, `STAFF`).
- Overview: today's orders, upcoming reservations, item counts, and basic operational metrics.
- Order queue: filter by status/fulfilment, inspect line items/options, update order & counter-payment status.
- Reservation manager: view by date/slot, capacity visibility, create/override/update reservation status.
- Menu management: categories, items, option groups, pricing, availability/sold-out toggles, image management. *(Owner-scoped for destructive/pricing changes or configurable per RBAC matrix.)*
- Business settings: opening hours, blackout dates, reservation slot capacity rules, cafe contact/location details *(Owner-only)*.
- Audit trail for sensitive admin actions (menu pricing/deletion, settings changes, status overrides, staff management).

## Out of scope until explicitly approved (V2+)
- Online payment gateway integration (Razorpay) — schema prepared in V1, gateway integration deferred to V2.
- Local delivery, delivery zones, driver/fleet tracking.
- Email, WhatsApp, or SMS automated notifications.
- Real-time WebSocket/Socket.IO kitchen screen push.
- Native mobile applications.
- Loyalty points, coupons, subscriptions, customer accounts/passwords.
- Multi-branch/franchise management, complex inventory/ingredient accounting, third-party delivery marketplace integrations.

## Success measures
Agree measurable targets with the owner. Candidate metrics: menu-to-cart conversion, checkout completion, reservation completion, order handling time, mobile performance, and reduction in manual booking/order calls. Do not invent baseline values or promise sales outcomes.

## Content required from client
- Official cafe name, logo, brand assets, and brand story.
- Address, map pin, phone, email, opening hours, and holiday schedule.
- Final menu, item descriptions, variants, add-ons, prices, tax rules (inclusive vs exclusive), allergens, and dietary claims.
- Dine-in table labels/numbering (if QR/table ordering uses table numbers) and pickup lead times.
- Reservation rules: slot duration/interval, max covers per slot, party-size limits, blackout dates, advance window, and cancellation/grace policy.
- Real photos: exterior, interior, staff, drinks, and dishes.
- Privacy policy and business/legal details.
