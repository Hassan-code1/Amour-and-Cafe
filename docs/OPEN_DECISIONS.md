# Open Decisions — Status & Remaining Items

## Confirmed Decisions (Locked for V1)
| Decision | Confirmed Choice | Impact |
|---|---|---|
| Tech Stack | React + Tailwind CSS (Vite) frontend; Node.js + Express backend (no Next.js) | Single Express API + React SPA; SEO handled via prerender/meta injection + sitemap |
| Database | **Supabase (PostgreSQL) + Prisma** (no parallel MongoDB implementation) | Relational schema, integer paise, Prisma migrations, advisory-locked slot capacity |
| Order Fulfilment | Dine-in / table ordering + Counter / takeaway pickup (no delivery in V1) | `tableLabel` for dine-in; no address/zone/delivery fee logic |
| Payment Workflow | Pay at counter / pickup for V1; `Payment` table kept V2-ready | No payment gateway secrets/webhooks in V1; counter payment status managed by staff |
| Reservation Capacity | Slot-based total seat/cover capacity with instant transactional confirmation | Concurrency lock per `(date, slotTime)`; no physical table assignment UI |
| Admin Auth & Notifications | Email/password RBAC (`OWNER` + `STAFF`), DB-backed HTTP-only sessions, on-screen tracking | No SMS/WhatsApp/email provider integration in V1 |
| Visual Direction | Proceed with provisional Olive/Parchment editorial system + explicit `[PLACEHOLDER]` markers | Build real design tokens + self-hosted `@fontsource` fonts cleanly |

## Remaining Decisions — Confirm Before / During Implementation

### Technical Decision Remaining Before Launch (M8)
| Decision | Options | Recommendation & Why It Matters |
|---|---|---|
| Production Hosting Topology | **Same-origin** (Express serves `/api/v1/*` + built SPA) *(Recommended)* vs **Split-origin** (Vercel/CF Pages + Render/Railway) | Same-origin avoids cross-site cookie (`SameSite=None`) friction, simplifies CSRF, and lets Express inject route-specific SEO meta/JSON-LD directly. |
| Admin Menu Image Upload | Owner-pasted HTTPS image URLs vs Signed upload to **Supabase Storage** (`POST /api/v1/admin/media/upload`) | Decide before M7; both supported without architectural change if `SUPABASE_URL` / bucket are provisioned. |
| Dine-in Table Identification | Free-text table input vs Predefined table selector / QR query param (`/menu?table=T4`) | Confirm with cafe owner before finalizing dine-in checkout UX (M5). |

### Business Content & Rules Pending From Cafe Owner
| Decision | Current State | Why It Matters |
|---|---|---|
| Cafe name, location, address, map pin, phone, email | Missing (`[PLACEHOLDER]`) | Brand copy, local SEO, `CafeOrCoffeeShop` JSON-LD, contact page |
| Existing logo / final brand guide | Missing (`PROVISIONAL` palette active) | Confirm whether provisional Olive/Parchment aesthetic fits the actual cafe |
| Menu catalog, variants/add-ons, prices, allergens, dietary tags | Missing (synthetic dev seed only) | Accurate ordering and safe customer allergen disclosures |
| Tax rules & currency display | Assumed INR (paise); `taxRateBps` & `pricesIncludeTax` configurable in `CafeSettings` | Accurate subtotal/tax breakdown on cart, checkout, and receipts |
| Opening hours, holiday blackouts, pickup lead time | Missing (synthetic defaults in dev) | Determines open ordering windows and bookable slots |
| Reservation rules (`slotIntervalMinutes`, `slotDurationMinutes`, `maxCoversPerSlot`, `maxPartySize`, `bookingAdvanceDays`, `minBookingNoticeMinutes`, `cancellationCutoffMinutes`) | Missing (configurable in `CafeSettings`) | Drives transactional availability and self-cancellation engine |
| Real photography (interior, exterior, drinks, dishes) | Missing (`[PLACEHOLDER]` frames) | Never present generated/stock images as real cafe dishes |
| Privacy notice, cancellation/refund policy, business legal info | Missing (`[PLACEHOLDER]`) | Required before production launch |
| Domain & hosting account ownership | Unknown | Client ownership at handover |

Do not silently invent cafe facts on the client's behalf. Use explicit `[PLACEHOLDER]` markers in UI/seed data until supplied.
