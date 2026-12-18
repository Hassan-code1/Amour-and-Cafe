# Project Agent Instructions

## Mission
Build a polished, reliable, mobile-first cafe website with public discovery, menu browsing, guest ordering, table reservations, and a protected admin dashboard. Treat this as a real client project, not a demo.

## Source of truth
- Read `README.md` and the relevant files in `docs/` before making changes.
- `docs/PROJECT_BRIEF.md` defines scope.
- `docs/DESIGN_SYSTEM.md` defines visual decisions; items marked PROVISIONAL must be confirmed with the client.
- `docs/ARCHITECTURE.md` and `docs/SECURITY.md` define engineering constraints.
- If instructions conflict, stop and explain the conflict instead of silently choosing.

## Mandatory workflow
1. Inspect the existing repository before proposing edits. Do not overwrite working code or scaffold a second app unnecessarily.
2. For any feature larger than a small isolated fix, write/update a concise plan with affected files, risks, and test strategy.
3. Implement one milestone at a time. Avoid unrelated refactors.
4. After each milestone, run relevant lint, typecheck, tests, and build commands that actually exist in the repo.
5. Verify user-facing flows in a browser when possible. Check responsive layouts, console errors, failed network requests, and keyboard interaction.
6. Review the diff. Summarize files changed, commands run, results, known gaps, and decisions needing owner input.
7. Never claim a test or browser check passed unless you actually ran it.

## Product and UX rules
- Prioritize mobile usability, accessibility, fast menu discovery, and a short checkout.
- Keep editorial brand storytelling on discovery pages; make ordering and booking flows clear and efficient.
- Do not invent cafe name, address, opening hours, menu items, prices, allergens, dietary claims, photos, policies, or legal details. Use clearly marked placeholders until supplied.
- Do not use fake testimonials, fake ratings, fake scarcity, or fabricated business metrics.
- Do not use generic AI visual tropes: blue/purple gradients, gratuitous glassmorphism, pill-shaped everything, random stock imagery, decorative blobs, or repetitive template sections.
- Use real client photography when supplied. Do not generate fake menu photography and present it as real food.
- Respect reduced-motion preferences and provide visible keyboard focus.

## Engineering rules
- Keep components focused and reusable; avoid giant page components.
- Validate all untrusted input on the server. Client validation is for usability only.
- Never trust client-submitted prices, totals, discounts, booking availability, or order status.
- Use database constraints/transactions for inventory, booking capacity, payment state, and order creation where appropriate.
- Verify payment webhooks server-side; make webhook processing idempotent.
- Protect admin routes and API endpoints server-side with authentication and role checks.
- Do not expose secrets, private keys, database credentials, or privileged tokens to the browser.
- Use parameterized queries/ORM-safe operations. Avoid unsafe raw SQL.
- Add loading, empty, error, success, and disabled states to interactive UI.
- Do not add dependencies without explaining why they are needed.
- Do not change architecture, package manager, or deployment strategy without approval.

## Data and privacy
- Collect the minimum personal data needed for the requested flow.
- Do not log full phone numbers, OTPs, passwords, payment secrets, or sensitive request bodies.
- Keep `.env` files and credentials out of Git. Update `.env.example` with variable names and safe placeholders only.
- Use synthetic data in development. Never seed real customer information.

## Working with uncertainty
Ask one concise question when a missing business decision blocks safe or correct implementation. Otherwise use an explicit TODO/placeholder and record it in `docs/OPEN_DECISIONS.md`.
