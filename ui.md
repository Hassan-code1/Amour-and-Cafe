# **Cafe Design System — The Art of a Premium Hospitality Brand**



Creative direction established

Design system v1.0



My recommendation is to approach this as a **luxury hospitality brand that happens to have a digital presence**, rather than a restaurant website that happens to look expensive.

The distinction matters.

A generic cafe website usually has:

- Beige background.
- Brown buttons.
- Coffee cup illustrations.
- Rounded cards.
- A large hero heading.
- Food cards in a three-column grid.
- Generic scroll animations.

We're going to avoid that entire visual language.

I want the website to feel like a combination of a premium independent coffee house, an editorial food magazine and a boutique hospitality brand.

# **01. Creative direction**

[Luxury Vintage Coffee Shop with Red Velvet Chairs and Dark Green Walls](https://images.openai.com/static-rsc-4/TYOXllfTRG2PYbYBQ-9_1osWXOLt2uu4jkRceym4cdkjOzqzGu_KyRocU77wLs27Fft9rfuiBBcF4A2WIGBdz6fbw4S2HX8K7rNWTN7cN0XykwtANzpGOKTffyO_B1QurkkFtcKiOnAC12xR4A8Lq9ydYL8drWALJy2KSCkIdeg?purpose=inline)

[Branding para restaurantes y marcas gastronómicas en Panamá · Estudio Varsovia](https://images.openai.com/static-rsc-4/NNbbYT7BhGaIXQbK19Krsrlewf5PNIPGbY1V2WJFpv91armXSqhuC4tJkuEg77LjQp2VzBLblwXJ8BbNHkeRXRn9E-ojV6e298R-WOeQE0UWaw2YcE-81MxuT0ohgraykaBtXzgTaSd2pmliHeZYfUWUly9ULPjQrb-ys64FNGo?purpose=inline)

[Lumone :: Behance](https://images.openai.com/static-rsc-4/1EtWB6E07e1jmuRpjp-XWQ1x_IuZShh9HnphLl-amTKldOvn1YqI9DZ5wNLegdACqTmpcFfBpI8GSN0ECXh1XmD9ssmfaqZQMRXLqO1ZXxlG0graVVH9-cIvgXgY18ht4TtG4cPygZJOk6g1jcncrEdf0cr97CCazYtPlK1Sd5w?purpose=inline)

17

# Maison de Café

WORKING CREATIVE DIRECTION · NOT A FINAL BRAND NAME

*An intimate world of coffee, food and considered experiences.*

A contemporary European-inspired hospitality aesthetic with warm materials, restrained colour, editorial typography and confident visual composition.

## **The personality**

| Attribute         | Direction                          |
| ----------------- | ---------------------------------- |
| Brand personality | Sophisticated, intimate, confident |
| Visual identity   | Editorial luxury                   |
| Atmosphere        | Warm, intimate, curated            |
| Typography        | Expressive serif + neutral grotesk |
| Layout            | Asymmetric editorial compositions  |
| Photography       | Cinematic, authentic, tactile      |
| Motion            | Slow, deliberate, understated      |
| Interactions      | Precise, responsive, unobtrusive   |

**The guiding principle:** Nothing should look expensive because it has unnecessary decoration. It should look expensive because every decision is intentional.

# **02. Colour system**

I don't recommend conventional coffee-shop brown and beige.

Instead, I propose a distinctive palette inspired by dark olive interiors, oxblood leather, aged paper, brushed brass and natural stone.

## **The signature palette**

**Olive Nocturne**

\#242820

**Primary brand**

Brand sections, navigation, footer, selected surfaces.

**Parchment**

\#F1EBDD

**Main canvas**

Main website background and editorial layouts.

**Oxblood**

\#672F35

**Accent**

Promotions, highlights, special moments.

**Aged Brass**

\#B69A70

**Metallic detail**

Fine borders, decorative details, icons.

**Limestone**

\#DDD4C3

**Secondary surface**

Menu sections, subtle background contrast.

**Charcoal Olive**

\#393A32

**Typography**

Body text, headings and dark surface details.

### **Colour usage rules**

Don't distribute colours equally.

| Colour          | Approximate visual usage |
| --------------- | ------------------------ |
| Parchment       | 45%                      |
| Olive Nocturne  | 25%                      |
| Photography     | 20%                      |
| Limestone       | 6%                       |
| Oxblood + Brass | 4%                       |

These are visual guidelines, not rigid CSS constraints.

### **Semantic colour tokens**

```
:root {
  /* Brand */
  --color-olive: #242820;
  --color-parchment: #F1EBDD;
  --color-oxblood: #672F35;
  --color-brass: #B69A70;

  /* Surfaces */
  --surface-primary: #F1EBDD;
  --surface-secondary: #DDD4C3;
  --surface-inverse: #242820;
  --surface-card: #EAE3D5;

  /* Text */
  --text-primary: #242820;
  --text-secondary: #66675D;
  --text-inverse: #F1EBDD;
  --text-muted: #777568;

  /* Borders */
  --border-subtle: #D4CBBB;
  --border-strong: #9C917E;

  /* Functional */
  --status-success: #426348;
  --status-warning: #93682E;
  --status-error: #963F3D;
  --status-info: #596B60;
}
```

Functional colours should remain distinct from decorative brand colours. For example, don't use oxblood for every error state.

# **03. Typography system**

Typography is one of the biggest differentiators between an ordinary website and an editorial luxury experience.

Use two font families, each with a clearly defined job.

Display typeface

# *Canela / Editorial Serif*

For large headlines, editorial statements and brand storytelling.

Alternatives: Cormorant Garamond or DM Serif Display.

Functional typeface

# Manrope

For navigation, product names, pricing, buttons, descriptions and dashboards.

Alternative: Inter or Geist Sans.

For a more accessible implementation, use Cormorant Garamond for the expressive serif and Manrope for functional typography.

### **Typography scale**

| Token      | Desktop | Mobile | Usage           |
| ---------- | ------- | ------ | --------------- |
| Display XL | 88px    | 52px   | Hero            |
| Display L  | 68px    | 44px   | Major sections  |
| H1         | 54px    | 38px   | Page heading    |
| H2         | 40px    | 32px   | Section heading |
| H3         | 28px    | 24px   | Subsection      |
| H4         | 20px    | 19px   | Card titles     |
| Body L     | 18px    | 17px   | Intro copy      |
| Body       | 15px    | 15px   | Regular text    |
| Small      | 13px    | 13px   | Metadata        |
| Eyebrow    | 11px    | 11px   | Labels          |

### **Typography rules**

- Use serif for emotion, not for every text element.
- Body text should remain sans-serif.
- Use uppercase labels with generous letter spacing.
- Avoid excessively bold headlines.
- Avoid ALL CAPS paragraphs.
- Limit italic serif usage to selected phrases.
- Use tabular numerals for prices and analytics.

Example:

**THE ART OF SLOW MORNINGS**

# *Good coffee. Better conversations.*

A thoughtfully curated selection of coffee, seasonal plates and little moments worth staying for.

**EXPLORE OUR MENU**

DISCOVER OUR STORY ↗

# **04. Layout and spacing system**

A luxury layout needs breathing room.

Don't put every section inside a card. Let the background, typography, imagery and whitespace create the composition.

### **Grid system**

| Property          | Desktop | Tablet | Mobile |
| ----------------- | ------- | ------ | ------ |
| Columns           | 12      | 8      | 4      |
| Side margins      | 64px    | 32px   | 20px   |
| Grid gap          | 24px    | 20px   | 12px   |
| Content max width | 1440px  | 100%   | 100%   |
| Section spacing   | 120px   | 88px   | 64px   |

### **Spacing tokens**

```
:root {
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;
  --space-9: 88px;
  --space-10: 120px;
}
```

### **Border radius**

This is important: don't give everything a 24px rounded corner.

| Component              | Radius  |
| ---------------------- | ------- |
| Main editorial images  | 2px–4px |
| Menu product images    | 2px     |
| Buttons                | 2px     |
| Inputs                 | 2px     |
| Admin panels           | 6px     |
| Modals                 | 8px     |
| Floating notifications | 4px     |

The public brand experience should be relatively sharp and architectural. The admin interface can be slightly more functional and forgiving.

# **05. Photography and art direction**

[Luxury Burgundy Perfume Branding & Mockup :: Behance](https://images.openai.com/static-rsc-4/-oNpZLs92dRmvO4SKrlny2rrBDu08qo8p3TKPHkX08wa33ygJFK6bNcSt68pdVXTmuG-d-KBvPWClMGeWsxMZb2IKAIvreW2WhQ9oxuD-2BmLPg2bClUt0F2Mb7Ax8lvZ_kVO4GJg_k4I0GIkNIeNUnmo1FLCEJIh0j8BF9mucs?purpose=inline)

[Rev & Roast Coffee — Mobile Espresso Bar Catering Across NJ, NY & PA](https://images.openai.com/static-rsc-4/Mj3OYiClylPAQonhuPJKhP1CAHYVonlYZiDYtqCmFxjy_cvq1ynp7RGCl38DkVz32obn5zFlHPoDQsfvpZXCrjgQhPBQ9w2ha2qo_MdqX-Q4ymXfkgt6cp7D7ZhR0lC-ArcMoqLbavZQaYu-ZM5VpIuK8TUm2AiFemOE-m9x71c?purpose=inline)

[La.Rue Creative Studio - Luxury Brand & Story Agency](https://images.openai.com/static-rsc-4/9XMQk5YerAAPx3UUQ2YHt8RPqok665-94ELu07rcJHio7jM_qmLQ3NKsU2VPbyP0PXoFV6rfvSZ9xDdassm1Y5p6RXh9gKWP1w65xKxo04xC-eY2Nkhi0qhl3nV_jLBt7zwglfJfj-XbWm3q9XwHlYEaPyZThg3RJfJQJgM_Xn4?purpose=inline)

13

Photography should do more work than decorative UI elements.

### **Photography categories**

1. Hero photography: interior or signature food composition.
2. Product photography: individual food and beverage items.
3. Lifestyle photography: people, hands, preparation and interactions.
4. Space photography: furniture, lighting and cafe interior.
5. Detail photography: coffee extraction, pastry textures, ingredients.

### **Photography rules**

- Natural or carefully controlled directional light.
- Authentic cafe environment.
- Warm but realistic colour grading.
- Close-up texture and detail.
- Consistent photographic treatment.
- No random stock photography.
- No generic AI-generated food pictures as substitutes for the actual menu.

**Important client requirement:** Arrange a professional photography session. A premium website with poor menu photographs will never feel premium.

# **06. Component design system**

Now let's define the actual reusable UI components.

## **Buttons**

Three button variants only.

**PRIMARY · OLIVE**

**ORDER YOUR FAVOURITES ↗**

**SECONDARY · OUTLINED**

**RESERVE A TABLE**

**TEXT · EDITORIAL**

**DISCOVER OUR STORY ↗**

Rules:

- Primary button: olive background.
- Secondary button: thin olive border.
- Text button: no background.
- Minimum interactive height: 48px.
- No excessive pill-shaped buttons.
- Transition duration: 180–250ms.
- Disabled, hover, focus and loading states required.

## **Menu product cards**

[Root Food — ET Studio](https://images.openai.com/static-rsc-4/M_6I8pbnnfBbisFfSOEHzu4ij42kn7OL3mvhnCIF2yvXy3YsdXo7AJloDRCSL5EzzTIJ0MSeEjSrCHCKqeAFPETB3CNy_VCu38K6KneseXKlh2-Sp9qdfGRvFHFPyk0gZ6yDXHncpiJvKPvRtFi_sOypI7FrXgSyYRSxyiDqmjk?purpose=inline)

[Côte & Cendre — Fine Dining Menu Page Experience by Dave Omeiza ❖ Framer Developer on Dribbble](https://images.openai.com/static-rsc-4/2aiRnxWvOy_oGAi6POkMXLpJAB5Ct9ZubLKoo0Sr-zzb-eLcnZS-6MmUipBf68Mn5BfsgzqZpCnGixCR6excoLornfgpuaSELfy74ficaK2nINO7rdrPtFPpNlgHpGnOw214TwKN5thzZ0lFCwBv6whPC-C-ti8X0IKO89jRBns?purpose=inline)

[Ceremony Coffee Roasters - Awwwards SOTD](https://images.openai.com/static-rsc-4/FTjUs5U7z5yQko39gUPpvYc0nBtu29kT7nzNjETiwoHlHidcxRO6Qn1aqPvHyM-up2ganHLax5UAE0w1FMh7sko30UQgGG7J3uIgd3tX9UYcH3B1MeSpEzAxlIlSqbgoORE3nVlYnkaMCSlZ588c8WMkQo4kUYAvaiaIiRLGz1M?purpose=inline)

14

A product card should feel like a page in a food magazine.

Information hierarchy:

1. Large food image.
2. Category or dietary indicator.
3. Product name.
4. One-line description.
5. Price.
6. Add action.

Don't put all this inside a floating white rounded card.

Suggested composition:

```
┌───────────────────────────┐
│                           │
│       FOOD IMAGE          │
│                           │
│                           │
└───────────────────────────┘
  SIGNATURE COFFEE

  Classic Cappuccino

  Double espresso, steamed
  milk and a delicate finish.

  ₹180                + ADD
```

Hover: subtle image scale, not a huge zoom or floating card animation.

On mobile, keep the add action easy to reach.

## **Navigation**

The navigation should be minimal and brand-oriented.

## MAISON.

MENU

STORY

VISIT

**ORDER**

NAVIGATION CONCEPT · DESKTOP

UX decisions:

- Transparent navigation over the hero.
- Changes to parchment background after scrolling.
- Logo remains left aligned.
- Menu, story and visit remain easily accessible.
- Order CTA always visually prominent.
- Mobile navigation uses a clean full-screen or compact drawer.
- Cart indicator shows item count.

Avoid a giant navbar with ten menu links.

## **Forms and inputs**

Forms should be elegant but extremely usable.

- Label above field.
- Thin border.
- Clear active/focus state.
- Visible error message.
- Proper autocomplete.
- Phone input with country code.
- Date and time controls designed for touch.
- No placeholder-only labels.

# **07. Page-by-page UX and UI decisions**

This is where the design system becomes a real website.

## **1. Homepage — the brand experience**

[Web Design Studio for Boutique Brands | Fleura Web Lab](https://images.openai.com/static-rsc-4/txBYkd-kJ1lM3C0H96jG5IWryx3BMpP1ZvyYNGGiIl59TSFUEf29QXustH-UGUqV1Uop-nfshoxuXLGDPYYiiFi_AeCDPDOemWXC58lRFLpMRbhgdnV1Tdghwrcz1b9E99jiyVJS1Iw9glbw6NtbT6UeXlZJRMa9JZESAMdjQ1o?purpose=inline)

[Web Design Studio for Boutique Brands | Fleura Web Lab](https://images.openai.com/static-rsc-4/Vk9AswXQK2BH64LHRi8xvI4YeQ74zy9xTNIA6AqKZSHRjAtt9C3Q9tT6ppL1907Ze96jPcryl5XRtof8j_y6fcqKEwhZNS03AEPERILbM5VzErWX1u91Ti5HyL86vk96t4Rl1vTn8iIO4i7dU0N3zSSeIG2MtE_OczKK4xzC70s?purpose=inline)

[Aristocrat Coffee Roasters - Chandler, AZ](https://images.openai.com/static-rsc-4/1Jno8bxPw-bibZLCLnqZYWUAgYS5LNJlx8qLov6u_gKaJ-aXYtG35ZDwC6ck6AGgMlBbCD9D16yhoz3crDMRGylEU4KMKV0e0aBmWwKVYuLrOpvQbPiMHJiQYkRcjCrr2HINHcXww0sd4QdAYzjQkdG5Yn0mt9aepLRn_8f58pg?purpose=inline)

12

Recommended page structure:

| Section             | Design direction                 |
| ------------------- | -------------------------------- |
| Navigation          | Minimal transparent navigation   |
| Hero                | Full-bleed cinematic photography |
| Brand introduction  | Large serif editorial statement  |
| Signature selection | Asymmetric food grid             |
| Story               | Split image and text             |
| Experience          | Interior photography             |
| Seasonal menu       | Editorial feature section        |
| Reservation         | Strong contrasting section       |
| Location            | Map, address and hours           |
| Footer              | Dark olive brand panel           |

**Hero decision:** Avoid centered text over a random coffee photograph.

Instead, use a full-width photographic composition, with the headline placed where the image has negative space.

The hero should contain only:

- Brand/location eyebrow.
- One expressive headline.
- One short supporting line.
- Order and reservation actions.

## **2. Menu page — commerce meets editorial**

[The Ivy Asia — Bigger Half](https://images.openai.com/static-rsc-4/RELFMJR1Ud_kqQ4DxWN_edcPwmTCu_og6wkfpob4hPd26ja9JUvR6X-tKjEZ5V7iQZJyv4UaEp696gKdMiuFvhM9dIQ90NxxSBXgwOcYYSIWIfLODvu7lp-u0rVY0dhTUwazhYygsPGVz-w7IX1AlYyh_vRM_CljbLeLuNeWJFs?purpose=inline)

[Vardo :: Behance](https://images.openai.com/static-rsc-4/eJiIAg7T6zYPzwiHT-lMC4qQhNCkUV7rGlcisnUKOioYQWKBNzyX8VMmqMPDUoKyw9I6V5csEJXTsQpwox4LXjEs0strk4MvOd5FtzV94cXYBPibQezZZ6uw5l_GaRRFXkKJFt3s5MvcDIm4pCGVBBy8w0u-WNHTOVJE2RvrEOo?purpose=inline)

[vista | Online shop for pastry devotees](https://images.openai.com/static-rsc-4/YHqT6wMCmJZj-RGtBkDQtjTYuCxPF2mtRzxN1MYKTUQHJyuc2KmOoP-Fc15XDzycfdlb7exQYHVetZBtmTLt6uu2tLSVxpD1hgoieG8EyQ-hN5VRW8zMlmivQ7D560qf7gt2w-JcG-tzrDpqAfIKSGWfK9Y7JK0VpBMPUCn8DgE?purpose=inline)

18

The menu page should prioritize usability over dramatic design.

Desktop:

- Category navigation at top or in a sticky side rail.
- Large editorial featured item.
- Two or three product columns depending on available space.
- Quick add controls.
- Persistent cart summary.

Mobile:

- Horizontal scrollable category selector.
- Two-column image grid where practical.
- Product detail bottom sheet.
- Sticky cart bar when items are added.

Don't force customers to scroll through a cinematic storytelling experience to find a cappuccino.

## **3. Product detail**

Use a dedicated product detail drawer or page depending on customization complexity.

- Large product photograph.
- Product name and description.
- Size options.
- Milk choices.
- Add-ons.
- Quantity selector.
- Dynamic price.
- Add to cart.

The price should update immediately when a customization changes.

## **4. Checkout — functional minimalism**

[(Archive) Gucci Online Store Redesign by Grigorii Andrienko on Dribbble](https://images.openai.com/static-rsc-4/9WgQ1e4IMIMEHouKx88D2sjE2KYWqWA5yKaxOPftnF3grA116rvroVJ5Xvs5fiV_l__jN7valUJFhGgXXQ06Xwi5Wk0315ugno6iwqDKa8TeZyW8GIaR3w5Ll9hqzLsMZw4IKCy0UmcP1s7N-WwJJ2ZOA8OUjve-4h5hSYC5jzI?purpose=inline)

[dribbble.com](https://dribbble.com/shots/21793086--Archive-Gucci-Online-Store-Redesign?utm_source=chatgpt.com)

This is not the place for unnecessary animation.

Use a two-column layout on desktop:

- Left: customer details and order preferences.
- Right: order summary.

Mobile: single-column layout, with a sticky total/confirmation action.

Target a checkout with as few required fields as the business genuinely needs.

## **5. Reservation experience**

[Brand Development, Website Design, and Collateral Design for The Stanford Park Hotel — Saturday Studio | Graphic Design, Branding Agency, Logo Design, Web Design | Charleston, SC](https://images.openai.com/static-rsc-4/mifhxf7Ed2tohR6tEyAnmk3tWyVn5UmvUVSNVocEPNxiut_H3Gr6n1gJ3kQkl5k9mLCnzBmmEIFYQ06rQF9yKrHkMAC3IdHf_Ll3RB1GmGInT_7nTK_6_8Ea3QjQU_c1SuhvcMsqFyPT6HaT8ARarsreTf-aHOb61cGa-5GUDiE?purpose=inline)

[saturdaystudio.com](https://saturdaystudio.com/portfolio/the-stanford-park-hotel?utm_source=chatgpt.com)

Make reservations feel like arranging an experience.

Recommended flow:

1. Choose guest count.
2. Choose date.
3. Select available time.
4. Enter contact details.
5. Confirm booking.
6. Display confirmation reference.

Don't use an intimidating long form with every field visible at once.

Show unavailable slots clearly. Don't imply a booking is confirmed until the server has successfully secured it.

## **6. Admin dashboard — separate visual language**

[Restaurant Management SaaS product - Order page by Josim for Zain's Studio on Dribbble](https://images.openai.com/static-rsc-4/3bSQgJgkYu5xq-URyhqKO3IEtpUF1N0iGfSacKEca05ItieDbe79CJwv4wAjsSRMBfbBNzjPXdA3FnsgKY4_f7ElMlOnebF657_WYa1BguqiOtqN_K8HLP1YI3CTHvYGmI0YhbdIFB26DodOEAxpuGJ1Ym2f_YnQzlhxe6u3Amc?purpose=inline)

[CheckinOs - Property and Booking Management System Dashboard UI by LAIN UI/UX for LAIN on Dribbble](https://images.openai.com/static-rsc-4/t3uzW9VXJ9848xHleSfwnWZDhp6qRshHEKQJ9Eei4Cs4q5xXq4Wi4kQMqjVhZJy9DGdmh2M5R7-qBGGRIJv2uRGmB_zodFqnxeR3TLoUOVtpl7gXLduKpNsOGCJU0vwYNzCLtl0J65IgttHIXJGQD6bNjJlcvLyOUux6B1_PAjU?purpose=inline)

[Restaurant Table Management Software and System | Eat App](https://images.openai.com/static-rsc-4/RHwrSRbbppvdC0kHyMAlBZrFkYeisSmqDLuBm0i5WBScI5ZQ03hzF_4vmrhfwQJ-9eBmPA8_XoCZy2_jzrGjfPOmwvtsJ-Xrg5CzPvWERRISzr7Yxv1Ta9DaElZT31whTu6SZGN7eTdyVIAId1ADX1uhvfTrJS2qQKAgTZvNJN8?purpose=inline)

14

The admin dashboard should use the same brand palette, but should not inherit the editorial layout of the public website.

Admin priorities:

- Dense but readable.
- High information clarity.
- Consistent tables.
- Clear status indicators.
- Fast keyboard and mouse interactions.
- Functional date filters.
- Real-time order notifications.
- Easy access to common actions.

For admin, use Manrope almost exclusively. Serif typography should be limited to occasional section headings.

# **08. Motion and interaction language**

Luxury motion is about restraint.

| Interaction      | Behaviour                   |
| ---------------- | --------------------------- |
| Hero             | Subtle 600–900ms reveal     |
| Images           | Gentle reveal, slight scale |
| Navigation       | Background transition       |
| Buttons          | Colour and 1–2px movement   |
| Page transitions | Short opacity/transform     |
| Product add      | Cart feedback               |
| Cart drawer      | Smooth slide-in             |
| Reservation      | Step transition             |
| Scroll           | Occasional subtle parallax  |

Motion rules:

- Use GSAP for major editorial sequences.
- Use CSS transitions for ordinary interactions.
- Avoid loading an animation library on every page if it isn't needed.
- Respect `prefers-reduced-motion`.
- Never block ordering or booking behind animations.
- Avoid scroll-triggered effects on every single element.

# **09. UI tokens and implementation foundation**

This is the starting CSS foundation for your frontend.

```

@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Manrope:wght@400;500;600;700&display=swap');

:root {
  /* Brand */
  --olive: #242820;
  --parchment: #F1EBDD;
  --oxblood: #672F35;
  --brass: #B69A70;
  --limestone: #DDD4C3;

  /* Surfaces */
  --bg-primary: var(--parchment);
  --bg-secondary: var(--limestone);
  --bg-dark: var(--olive);
  --bg-card: #EAE3D5;

  /* Text */
  --text-primary: #242820;
  --text-secondary: #66675D;
  --text-inverse: #F1EBDD;

  /* Typography */
  --font-display: 'Cormorant Garamond', serif;
  --font-body: 'Manrope', sans-serif;

  --text-display: clamp(3.25rem, 7vw, 5.5rem);
  --text-h1: clamp(2.4rem, 5vw, 3.375rem);
  --text-h2: clamp(2rem, 4vw, 2.5rem);
  --text-body: 0.9375rem;

  /* Layout */
  --container-width: 1440px;
  --gutter: clamp(20px, 4.5vw, 64px);

  /* Spacing */
  --section-space: clamp(64px, 9vw, 120px);

  /* Borders */
  --border-color: #D4CBBB;
  --border-dark: #777568;

  /* Motion */
  --ease-luxury: cubic-bezier(.22, 1, .36, 1);
  --duration-fast: 180ms;
  --duration-normal: 250ms;
  --duration-slow: 700ms;

  /* Shape */
  --radius-sm: 2px;
  --radius-md: 6px;
  --radius-lg: 8px;
}

* {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
  background: var(--bg-primary);
}

body {
  margin: 0;
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: var(--font-body);
  font-size: var(--text-body);
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

h1, h2, h3 {
  font-family: var(--font-display);
  font-weight: 400;
  line-height: 1.05;
  letter-spacing: -0.035em;
}

button, input, select, textarea {
  font: inherit;
}

button {
  cursor: pointer;
}

img {
  display: block;
  max-width: 100%;
}

::selection {
  background: var(--oxblood);
  color: var(--parchment);
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}

```

For production, self-host licensed font files or use a reliable font provider, rather than making your entire typography dependent on an external import.

# **10. Design system rules — what we will never do**

## **The anti-generic checklist**

No default purple/blue gradients.

No excessive glassmorphism.

No pill-shaped everything.

No generic three-card section repeated throughout.

No unnecessary floating blobs or decorative circles.

No random stock coffee photographs.

No animation just for the sake of animation.

No oversized empty sections without purpose.

Real brand identity and consistent photography.

Purposeful asymmetric compositions.

Editorial typography and intentional whitespace.

Fast, accessible ordering and booking.

# **11. UX decisions that matter more than aesthetics**

A luxury brand shouldn't make ordinary tasks difficult.

| Decision                              | Reason                      |
| ------------------------------------- | --------------------------- |
| Order CTA always discoverable         | Revenue conversion          |
| Menu accessible within one click      | Reduce friction             |
| Guest checkout                        | No forced account creation  |
| Persistent cart                       | Prevent lost orders         |
| Clear pickup/dine-in selection        | Prevent order confusion     |
| Real-time availability                | Prevent failed reservations |
| Visible booking confirmation          | Build customer confidence   |
| Click-to-call and directions          | Convert local visitors      |
| Clear prices and taxes                | No checkout surprises       |
| Accessible contrast and touch targets | Inclusive usability         |

A good rule: **Editorial experience on discovery pages; transactional efficiency on conversion pages.**

# **12. Design implementation workflow**

Don't start building the whole website from this document alone. First create these design artifacts.

## **Design production sequence**

1. **Brand discovery**

   Collect logo, actual photographs, competitor references, menu and target audience.
2. **Brand moodboard**

   Finalize colour, typography, photography and material direction.
3. **Design tokens**

   Create colour, typography, spacing, grid, radius and motion variables.
4. **Component library**

   Buttons, inputs, navigation, cards, menus, drawers, modals and status indicators.
5. **High-fidelity page designs**

   Homepage, menu, product detail, cart, checkout, reservation and admin.
6. **Responsive prototypes**

   Validate desktop, tablet and mobile user journeys.
7. **Development**

   Translate approved designs into reusable React components.

## **My recommendation before finalizing the visual identity**

The system above is a strong proposed direction, but one thing will make a massive difference: the actual cafe's identity.

I would not lock the final design around a European-inspired brand if the client operates a contemporary Indian cafe, a traditional Rajasthani cafe or a youthful specialty coffee shop. We should preserve the same quality of art direction while making the visual identity authentic to the business.

**I need one important detail:**

What kind of cafe is the client operating?

**Cafe positioning**

Premium specialty coffee house

Modern urban cafe / restaurant

Traditional / heritage-inspired Indian cafe

Patisserie / bakery / dessert cafe

Youth-oriented casual cafe

Not decided yet

**Brand location**

**Brand identity**

Client already has a logo and brand identity

Logo exists, but no complete brand system

Need to create the brand identity from scratch

Refine the brand direction&#x20;

My intended outcome is a design system that could realistically be used by a professional design agency to produce the website—not another generic AI-generated cafe template.