# Motion Direction & GSAP Choreography — Amour and Cafe

**Status:** Motion Engineering Blueprint (Stages 1–3).  
**Scope:** Public editorial web application (`apps/web/src/`) using `gsap` (`^3.15.1`) and `ScrollTrigger` via SSR-safe, React 19 StrictMode-safe primitives under `apps/web/src/lib/motion/`.

---

## 1. Stage 1 — Complete Website Motion Audit

### 1.1 Route & Component Inventory

| Surface / Route | Sections & Landmarks | Image Containers & Aspect Ratios | Typography Hierarchy | Interactive / Dynamic Risks |
|---|---|---|---|---|
| **Global Chrome** (`SiteHeader`, `MobileNavDrawer`, `SiteFooter`) | Sticky-ready header (`min-h-[76px]`, `1px` olive hairline), mobile full-height dark drawer (`z-50`), dark `Olive Nocturne` footer (`#242820`) with brass hairline (`EditorialRule`) | None (SVG icons & brand wordmark) | Wordmark `Cormorant Garamond` `24px–28px`, nav links `14px` `Manrope`, footer headings `30px` display | Header must never clip mobile drawer; drawer focus trap & Escape handling must stay synchronous and never wait on animation |
| **Shared Intro** (`PageIntro`) | Breadcrumb trail, eyebrow, `<h1>`, optional `lead`, optional right-column `aside` (`lg:col-span-4 lg:col-start-9`) | None | `<h1>` `36px / 54px`, lead `16px–18px` | Used on `/menu`, `/about`, `/reserve`, `/location`, `/hours`, `/contact`, `/policies` — above-the-fold mount entrance must not delay first paint |
| **Home** (`/`, `HomePage.tsx`) | 5 bands: (1) Dark hero (`data-surface="dark"`), (2) `01 · The Space` asymmetric split, (3) `02 · Coffee & Kitchen` limestone band, (4) `03 · Hours & Cadence` + `04 · Visit & Inquiries` two-column band, (5) Bottom conversion band | `heroExterior` (`3/4`, `loading="eager"`, `fetchPriority="high"`), `diningRoom` (`16/10`), `latteTable` (`1/1`) | Hero `<h1>` `42px -> 58px -> 82px`, italic tagline `24px -> 30px`, section `<h2>` `32px -> 40px` | `heroExterior` is the primary LCP candidate; `EditorialImage` uses `aspect-[...]` boxes (`width` + `height` attrs) so CLS = 0 |
| **Menu** (`/menu`, `MenuPage.tsx`, `MenuFiltersBar`, `MenuItemCard`, `MobileCartBar`) | `PageIntro`, sticky `MenuFiltersBar` (`sticky top-0 z-30`), live status bar, category sections with `1–3` col card grids (`md:grid-cols-2 lg:grid-cols-3`), mobile sticky bottom cart bar (`z-40`) | `MenuItemCard` top media (`aspect-[16/10]`) when `resolveMenuItemMedia` resolves photo | Category `<h2>` `30px -> 36px`, card `<h3>` `24px`, price `16px`, badges `11px` | **Async fetch** (`fetchPublicMenu`) changes document height after mount; `MenuFiltersBar` is `position: sticky` (ancestors MUST NOT carry CSS `transform`); rapid filter switching must never hide cards |
| **About** (`/about`, `AboutPage.tsx`) | `PageIntro`, split narrative (`01 · The Café`, `02 · Coffee Bar`, `03 · Kitchen & Table`) + stacked right-column media, bottom `Visit Us` band | `communityTable` (`16/10`), `baristaCounter` (`4/5`) | `<h2>` `32px -> 40px`, `<h3>` `24px -> 28px`, narrative `14px–18px` | Stacked two-image right column (`lg:col-span-5 lg:col-start-8`) is ideal for restrained `±18px` parallax without touching sticky layouts |
| **Reserve** (`/reserve`, `ReservePage.tsx`, `ReservationBookingForm`) | `PageIntro`, single-column transactional reservation flow | None | Form headings & slot buttons (`min-h-[44px]`) | Transactional booking flow: zero scroll-jacking, zero blocking reveals on slot buttons or validation alerts |
| **Location** (`/location`, `LocationPage.tsx`) | `PageIntro`, campus address + `storefrontEntrance` split, interactive Google Maps embed (`320px/400px`), numbered `ARRIVAL_NOTES` (`01`–`03`) | `storefrontEntrance` (`16/10`), `<iframe>` map (`h-[320px] md:h-[400px]`) | `<h2>` `32px -> 40px`, arrival `<h3>` `24px` | `<iframe>` lazy-loads external map tiles; container has fixed height (`320px`/`400px`) to prevent CLS |
| **Opening Hours** (`/hours`, `OpeningHoursPage.tsx`) | `PageIntro` with current status card aside, 7-day `dl` schedule, blackout notices & service timing cards | None | `<h2>` `26px–32px`, schedule rows `16px` | Clean hairline row reveals; keep `Today` badge immediately legible |
| **Contact** (`/contact`, `ContactPage.tsx`) | `PageIntro`, direct channel `dl` (tel, mail, address) + two status/action cards | None | `<h2>` `26px–40px`, tel/mail links `24px` display | Telephone/email links must remain stable `min-h-[44px]` hit targets |
| **Policies** (`/policies`, `PoliciesPage.tsx`) | `PageIntro`, 2-col layout (`lg:col-span-3` anchor nav + `lg:col-span-8` policy `<article>` sections with `scroll-mt-10`) | None | `<h2>` `30px`, body `14px–16px` | **Hash navigation** (`/policies#reservations`, `/policies#privacy`) jumps directly down the page; items above or jumped past must never get stuck at `opacity: 0` |
| **Overlays** (`CartDrawer`, `ItemCustomizationModal`) | Right slide-over drawer (`max-w-md`, `z-50`), centered/bottom-sheet dialog (`max-w-xl`, `z-50`) | None | `<h2>` `24px–28px` | Focus-trapped dialogs (`trapFocusKeyDown`); backdrop + panel transitions must remain `180ms–250ms` and immediately mount/unmount cleanly for screen readers and tests |

### 1.2 Design Tokens & Geometry Constraints

- **Palette:** Olive Nocturne `#242820`, Parchment `#F1EBDD`, Oxblood `#672F35`, Aged Brass `#B69A70`, Limestone `#DDD4C3`, Charcoal Olive `#393A32`.
- **Typography:** Display `Cormorant Garamond` (`400`, `500`, `600`, italic `400`/`500`), UI/Body `Manrope` (`400`–`700`).
- **Grid & Container:** `.editorial-container` (`max-width: 1440px`, side gutters `20px` mobile / `32px` tablet / `64px` desktop; `12` desktop / `8` tablet / `4` mobile grid columns).
- **Geometry:** Sharp `2px` public radius (`--radius-editorial: 2px`), `1px` architectural hairlines (`border-olive-nocturne/15`, `border-aged-brass/35`).

### 1.3 Audit Findings: CLS, SSR, Hydration & ScrollTrigger Risks

1. **SSR Prerendering (`entry-server.tsx` + `scripts/prerender.mjs`):**
   - `renderToString` executes in Node without `window` or `document`.
   - *Mitigation:* Never call `gsap.registerPlugin(ScrollTrigger)` or `window.matchMedia` at module top level. Guard all plugin registration inside `ensureGsapRegistered()` (`typeof window !== 'undefined'`), and use `useIsomorphicLayoutEffect` to prevent React SSR `useLayoutEffect` warnings.
2. **Stuck `opacity: 0` Elements (JS, Fast Scroll, Hash Jumps, Vitest/jsdom):**
   - GSAP `gsap.from(..., { opacity: 0, scrollTrigger })` defaults to `immediateRender: true`, which sets inline `opacity: 0` immediately on mount—leaving sections invisible in jsdom tests, SSR snapshots, or fast hash jumps (`#reservations`).
   - *Mitigation:* Use `immediateRender: false` on all `ScrollTrigger` reveals, check `rect.bottom < 0` (already scrolled past) before animating, restore clean inline styles with `clearProps`, and skip GSAP animation entirely when `shouldSkipMotion()` (`SSR`, missing `window.matchMedia` in jsdom, or `prefers-reduced-motion: reduce`).
3. **LCP Protection on `/` Hero:**
   - `BRAND_MEDIA.heroExterior` (`3/4`, `loading="eager"`, `fetchPriority="high"`) is the primary LCP element.
   - *Mitigation:* `HeroChoreography` animates `[data-hero-frame]` with subtle transform/scale settle (`y: 12`, `scale: 1.025 -> 1`) while keeping `opacity: 1`, and uses `opacity: 0.01 -> 1` with `y: 14` on `[data-hero-item]` text/CTA children so first paint is never blocked.
4. **Sticky Positioning vs. CSS `transform` Containing Blocks:**
   - `MenuFiltersBar` uses `position: sticky; top: 0; z-30`. Any ancestor with a residual `transform` breaks `position: sticky`.
   - *Mitigation:* Never wrap `MenuFiltersBar` or `main` inside an element with persistent `transform`. `EditorialReveal` clears `transform` on completion (`clearProps: 'transform,opacity,clipPath'`) and only wraps discrete sections/cards, never sticky containers.
5. **Async Catalog & Availability Height Shifts:**
   - `MenuPage` loads catalog items asynchronously after initial render, shifting the vertical position of `SiteFooter` and lower sections.
   - *Mitigation:* `gsapSetup.ts` exposes `refreshScrollTriggers()` to recalculate `ScrollTrigger` positions after `MenuPage` finishes loading or filtering.
6. **React 19 StrictMode Double-Mount:**
   - Development double-invocation of effects can leave duplicate `ScrollTrigger` instances or orphaned tweens.
   - *Mitigation:* Every motion primitive creates a scoped `gsap.context(..., rootRef)` and returns `() => ctx.revert()` cleanly on unmount.

---

## 2. Stage 2 — Motion Direction & Principles

### 2.1 Personality
**Architectural, deliberate, unhurried**—like turning linen pages of a European food magazine or afternoon sunlight shifting across limestone. Motion reinforces typographic hierarchy, spatial calm, and tactile craft without calling attention to itself.

### 2.2 Easing & Pacing
- **Primary Luxury Curve:** `--ease-luxury: cubic-bezier(0.22, 1, 0.36, 1)`
  - Exported in `gsapSetup.ts` as `LUXURY_EASE` (exact mathematical cubic-bezier `EaseFunction`), `LUXURY_EASE_CSS`, and `LUXURY_EASE_GSAP` (`'power3.out'`).
  - Fast, poised initiation followed by a long, silk-smooth deceleration into rest.
- **Pacing Tokens:**
  - **Micro-interactions** (hover hairlines, magnetic pull, button feedback): `180ms–250ms` (`0.18s–0.25s`, default `0.20s`).
  - **Editorial Reveals** (headings, narrative columns, cards, footer): `650ms–850ms` (`0.65s–0.85s`, default `0.72s`).
  - **Hero Entrance:** `750ms` (`0.75s`) with `80ms` (`0.08s`) stagger.
- **Prohibited Curves:** Zero bounce (`Bounce`), zero elastic (`Elastic`), zero back/spring overshoot (`Back`), zero scroll-jacking.

### 2.3 Visual Rules
1. **Subtle Mask / Clip Reveals:** Optional `clipPath` inset reveal respecting sharp `2px` editorial corners (`inset(0% 0% 100% 0% round 2px)` -> `inset(0% 0% 0% 0% round 2px)`).
2. **Gentle Vertical Translate:** `12px–20px` (`14px` in hero, `16px` in scroll reveals). Never excessive `60px+` swoops.
3. **Image Hover Ceiling:** `1.03x` maximum image scale on hover (`duration: 0.5s`, `cubic-bezier(0.22, 1, 0.36, 1)`), strictly inside `overflow-hidden rounded-[2px]`.
4. **Pointer & Reduced-Motion Discipline:**
   - Strict `@media (prefers-reduced-motion: reduce)` fallback in `styles/index.css` and `prefersReducedMotion()` runtime early return across every GSAP primitive.
   - Pointer-tracking micro-interactions (`MagneticHairlineButton`) only activate on `(pointer: fine)` devices—never on touch/coarse pointers.
5. **Zero Stuck `opacity: 0` Elements:** Every element renders visible in SSR, jsdom, and reduced-motion environments, and uses `immediateRender: false` for scroll-triggered animations.

---

## 3. Stage 3 — Section-by-Section Animation Storyboard

### 3.1 Initial Load & Hero (`/` and `PageIntro`)
- **Target:** `HomePage` dark hero (`HeroChoreography`) and sub-page `PageIntro` header block.
- **Choreography:**
  1. `[data-hero-item]` sequence (`Eyebrow` -> `<h1>` -> italic tagline -> story paragraph -> CTA row -> brass `EditorialRule` -> `<dl>` service/location strip): `y: 14px -> 0`, `opacity: 0.01 -> 1`, `duration: 0.75s`, `stagger: 0.08s`, `ease: LUXURY_EASE`.
  2. `[data-hero-frame]` (`heroExterior` container): keeps `opacity: 1` for instant LCP while settling gently from `y: 12px`, `scale: 1.025 -> 1` over `0.85s`.
- **Fallback:** Renders fully visible immediately under SSR and `prefers-reduced-motion`.

### 3.2 Sticky / Scroll Navigation Hairline (`SiteHeader` & `MenuFiltersBar`)
- **Header (`SiteHeader`):** Remains cleanly anchored with `border-b border-olive-nocturne/15`; navigation links use `180ms–220ms` hairline underline transitions and restrained `MagneticHairlineButton` pull (`±4px`) on primary desktop CTAs.
- **Menu Filters (`MenuFiltersBar`):** `sticky top-0 z-30` parchment/95 backdrop stays un-transformed at all times; active category tab transitions borders and surface tones in `180ms`.

### 3.3 Editorial Scroll Choreography (`EditorialReveal`)
- **Target:** Narrative copy blocks (`HomePage` `01 · The Space`, `03 · Hours & Cadence`, `04 · Visit & Inquiries`, bottom invitation band; `AboutPage` sections `01–03`; `OpeningHoursPage` schedule & notice cards; `ContactPage` channels & status cards; `PoliciesPage` articles).
- **Choreography:** Triggers at `start: 'top 88%'`, `once: true`, `y: 16px -> 0`, `duration: 0.72s`, `ease: LUXURY_EASE`, `immediateRender: false`. Optional `clip` mask on featured section frames or callout blocks.

### 3.4 Menu Grid Stagger (`MenuPage` & `MenuItemCard`)
- **Target:** Category section headers + `MenuItemCard` grids (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`).
- **Choreography:**
  - Each category wrapper uses `EditorialReveal` with `staggerSelector="[data-menu-card]"` (`stagger: 0.06s`, `y: 14px`, `duration: 0.68s`).
  - Once `fetchPublicMenu` resolves, call `refreshScrollTriggers()` so triggers align with hydrated heights.
  - Card photography hover (when present) caps at `scale(1.03)` over `500ms` with `--ease-luxury`.
  - Filtering/searching keeps results immediately responsive—never re-hides items with blocking delays.

### 3.5 Split Story Parallax (`ParallaxFrame`)
- **Target:** Editorial photography across split narrative bands (`HomePage` `diningRoom` & `latteTable`; `AboutPage` `communityTable` & `baristaCounter`; `LocationPage` `storefrontEntrance`).
- **Choreography:**
  - Outer frame: `overflow-hidden rounded-[2px]` matching `EditorialImage` corners.
  - Inner media track: vertical `ScrollTrigger` scrub (`start: 'top bottom'`, `end: 'bottom top'`, `scrub: 0.4`) moving `-18px` to `+18px` on desktop/tablet (`±10px` on narrow mobile viewports) with `1.08` overscan scale so edges never expose background.
  - Completely bypassed under `prefers-reduced-motion: reduce`.

### 3.6 Hospitality Notes, Status Callouts & Authentic Pull-Quotes
- *Constraint (`AGENTS.md`):* No fabricated testimonials, star ratings, or fake reviews.
- **Target:** Authentic editorial pull-quotes (`SiteFooter` left-border note, `PageIntro` asides, `OpeningHoursPage` blackout notices, `LocationPage` `ARRIVAL_NOTES`).
- **Choreography:** Subtle staggered list reveal (`staggerSelector="[data-reveal-item]"`, `stagger: 0.06s`, `y: 12px`, `duration: 0.68s`).

### 3.7 Visit & Map Reveal (`LocationPage`)
- **Target:** Campus address + `storefrontEntrance` (`ParallaxFrame`), Google Maps `<iframe>` container (`EditorialReveal` with `clip` and `duration: 0.8s`), and numbered `ARRIVAL_NOTES` list (`01–03` staggered `0.07s`).
- **Safety:** Map `<iframe>` height (`320px` / `400px`) is locked before animation so tile loading causes zero CLS.

### 3.8 Drawers & Modals (`CartDrawer`, `MobileNavDrawer`, `ItemCustomizationModal`, `MobileCartBar`)
- **Target:** Overlays (`z-50`) and mobile sticky cart bar (`z-40`).
- **Choreography:**
  - Backdrop fades cleanly over `200ms` (`0 -> 0.6` opacity of `#242820`).
  - Drawer panel glides `x: 24px -> 0` (`240ms`, `LUXURY_EASE`); modal panel settles `y: 14px -> 0` (`220ms`, `LUXURY_EASE`).
  - Focus management (`closeButtonRef.current?.focus()` and `trapFocusKeyDown`) remains immediate and synchronous so keyboard navigation and screen readers are never blocked.

### 3.9 Footer Reveal (`SiteFooter`)
- **Target:** `data-surface="dark"` footer columns (`Brand`, `Visit & Direct Contact`, `Explore & Policies`) and brass `EditorialRule`.
- **Choreography:** `EditorialReveal` with `staggerSelector="[data-footer-col]"`, `y: 14px`, `stagger: 0.07s`, `duration: 0.72s`, `start: 'top 92%'`, `once: true` so the bottom of the page settles deliberately without ever remaining hidden.

---

## 4. Stage 4 — Reusable Primitive Reference (`apps/web/src/lib/motion/`)

| Export | Purpose | Key Props / Defaults |
|---|---|---|
| `gsapSetup.ts` | Idempotent `ScrollTrigger` registration, `LUXURY_EASE` (`0.22, 1, 0.36, 1`), `prefersReducedMotion()`, `shouldSkipMotion()`, `isFinePointer()`, `refreshScrollTriggers()`, `useIsomorphicLayoutEffect` | SSR-safe & jsdom-safe; zero top-level DOM/window side effects |
| `HeroChoreography` | Above-the-fold mount choreography for `[data-hero-item]` & `[data-hero-frame]` | `delay = 0.04`, `duration = 0.75`, `stagger = 0.08`, `y = 14` |
| `EditorialReveal` | Scroll-triggered reveal with `gsap.context()` cleanup, `immediateRender: false`, optional `clip` & `staggerSelector` | `delay = 0`, `y = 16`, `duration = 0.72`, `clip = false`, `stagger = 0.06`, `start = 'top 88%'`, `once = true`, `as = 'div'` |
| `ParallaxFrame` | `±18px` vertical scrub parallax inside `overflow-hidden rounded-[2px]` | `distance = 18`, `overscan = 1.08`, `scrub = 0.4`, `disabled = false` |
| `MagneticHairlineButton` | Restrained `200ms` magnetic pointer micro-interaction (`(pointer: fine)` + reduced-motion safe) | `strength = 0.18`, `maxOffset = 5`, `duration = 0.2`, `showHairline = false`, `hairlineTone = 'oxblood'` |

---

## 5. Stage 5 — Home Page Noomo-Inspired GSAP + Lenis Choreography

The Home page (`/`) layers `lenis` smooth wheel scrolling (`duration: 1.15`, `wheelMultiplier: 0.95`, synced via `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker`) with a dedicated modular hook (`apps/web/src/hooks/useHomeScrollChoreography.ts`) targeting `[data-anim-*]` markers:

- **Sticky Header (`SiteHeader`):** Initial staggered entrance (`y: -10 -> 0`, `stagger: 0.04`), scroll-aware hide on scroll down past `140px`, glass-compressed parchment reveal on scroll up (`backdrop-blur-[12px]`, `rgba(241, 235, 221, 0.92)`), and sibling `<MobileNavDrawer>` outside `<header>` so header transforms/filters never clip fixed drawers.
- **Hero (`[data-anim-section="hero"]`):** Mount `SplitText` masked line reveals (`pb-1`, `.anim-line-mask` descender padding, reverted `onComplete`), `clipPath` exterior frame reveal, radial ambient brass glow drift, and multi-plane `scrub: 1` depth parallax.
- **01 · The Space (`[data-anim-section="space"]`):** Horizontal-scrubbed monumental watermark (`0.035` opacity), scroll-scrubbed word-by-word ink-fill reveal (`opacity: 0.28 -> 1`), vertical curtain reveal + inner zoom parallax, and counter-drifting `1px` aged-brass corner frame.
- **02 · Coffee & Kitchen (`[data-anim-section="craft"]`):** Asymmetric counter-parallax (`±36px` / `±16px`), left-to-right `scaleX` ledger hairlines, and `(pointer: fine)` row hover shifts (`x: 8`, brass tint, oxblood highlight).
- **Kinetic Editorial Band (`[data-anim-section="band"]`):** Center-outward `1px` rule draws (`scaleX: 0 -> 1`) and horizontal headline drift inside `overflow-x-clip`.
- **03 · Voices from Campus & Kota (`TestimonialsSection`):** Desktop (`min-width: 1024px`) pins the section (`pin: true`, `anticipatePin: 1`, `end: '+=180%'`) and scrubs a horizontal 4-card rail with live progress bar + `01 — 04` counter; `<1024px`, SSR, jsdom, and `prefers-reduced-motion: reduce` remain in the responsive 1/2-column grid with zero horizontal clipping.
- **Visit Us & Site Pin (`VisitCampusSection`):** Masked heading entrance, sequential left-to-right `scaleX` rules, and a `perspective: 1200px` 3D-to-flat scrubbed dark blueprint card with grid drift, downward brass coordinates bar (`scaleY`), and subtle pin ring pulse.
- **Footer (`SiteFooter`):** Staggered column reveal, downward quote border draw (`scaleY`), and left-to-right sliding link underlines (`Explore` & `Policies`).
- **Pointer Micro-Interactions:** Frosted parchment `PhotoCursorPill` (`gsap.quickTo`, `(pointer: fine)` only) over the three large Home editorial photographs, plus `MagneticHairlineButton` (`±5px`) on primary CTAs.
