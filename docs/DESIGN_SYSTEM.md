# Design System — Provisional Direction

**Status: PROVISIONAL.** This is a starting art direction, not approved cafe branding. Validate it against the actual cafe name, positioning, interior, menu, audience and supplied brand assets before polishing.

## Art direction
Contemporary boutique hospitality with an editorial food-magazine sensibility: warm, intimate, confident, tactile, and restrained. Use expressive typography, generous negative space, asymmetrical image compositions and authentic photography. Avoid a generic SaaS dashboard look on public pages.

## Provisional palette
| Token | Value | Intended use |
|---|---|---|
| Olive Nocturne | `#242820` | Primary brand / dark sections |
| Parchment | `#F1EBDD` | Main page canvas |
| Oxblood | `#672F35` | Selective accent |
| Aged Brass | `#B69A70` | Fine details, not small text |
| Limestone | `#DDD4C3` | Secondary surface |
| Charcoal Olive | `#393A32` | Main text |

Suggested balance: parchment-led pages, olive anchors, photography as a major visual element, oxblood/brass used sparingly. Check all text/background pairs for WCAG contrast; never use brass as body text without testing.

## Typography
- Display: Cormorant Garamond (or a properly licensed equivalent).
- Interface/body: Manrope (or a comparable neutral sans).
- Use a clear hierarchy rather than many font sizes.
- Load fonts efficiently; prefer self-hosted licensed files or a reliable font provider with sensible fallbacks.

Suggested desktop/mobile sizes:
- Display XL: 88 / 52 px
- Display L: 68 / 44 px
- H1: 54 / 38 px
- H2: 40 / 32 px
- H3: 28 / 24 px
- Body: 15–18 px
- Small/eyebrow: 11–13 px

## Layout and shape
- Max content width: approximately 1440 px.
- Grid: 12 columns desktop, 8 tablet, 4 mobile.
- Side margins: 64 desktop, 32 tablet, 20 mobile.
- Section spacing: generous on editorial pages; tighter in transactional flows.
- Public brand surfaces: mostly square/low-radius (2–4 px); admin panels may use 6–8 px.
- Do not put every section or product inside a floating rounded card.

## Photography
- Prioritize real cafe photography supplied/approved by the client.
- Use consistent lighting and image treatment; show real dishes and spaces.
- Never imply placeholder or generated food imagery is an actual menu item.
- Provide meaningful alt text; decorative images use empty alt text.

## Component behavior
- Buttons: clear hierarchy, minimum 44–48 px touch target, visible focus, loading/disabled states.
- Forms: persistent labels, inline validation, clear errors, autocomplete and mobile-friendly inputs.
- Product cards: image, category (if useful), item name, concise description, price, add action.
- Cart: visible item count and total; persist appropriately across navigation; server recalculates totals.
- Menu navigation: easy category switching; sticky behavior only when it helps.
- Admin: prioritize density, scanability, status clarity, filters and keyboard-friendly tables.

## Page experience
- Home: clear proposition, compelling real hero image, menu/order CTA, featured items, story, visit details.
- Menu: category navigation, readable descriptions/prices, clear sold-out state, fast add-to-cart.
- Item customization: show variants/add-ons and update price transparently.
- Checkout: guest-first, short, explain fulfilment and charges before confirmation.
- Reservation: few steps, clear availability, confirmation and cancellation information.
- Admin: operational clarity over decorative animation.

## Motion
Use motion to communicate state and hierarchy, not as decoration. Keep transitions short and purposeful; respect `prefers-reduced-motion`. Avoid scroll-jacking and animation that delays ordering.

## Anti-patterns
No blue/purple gradients, overused glassmorphism, pill-everything, giant empty hero with vague copy, fake reviews, random stock photos, excessive parallax, or repeated identical three-card sections.
