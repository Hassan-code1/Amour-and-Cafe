# Database Migrations & Seed Runbook (Supabase PostgreSQL + Prisma)

## Architecture Summary
- **Engine:** PostgreSQL (Supabase managed PostgreSQL in development/production).
- **ORM:** Prisma (`apps/api/prisma/schema.prisma`).
- **Connection strings:**
  - `DATABASE_URL`: Pooled PgBouncer/Supavisor connection URL used by the application runtime (`?pgbouncer=true` on Supabase pooler port `6543`).
  - `DIRECT_URL`: Direct PostgreSQL connection URL (port `5432`) used by Prisma CLI for migrations (`prisma migrate deploy` / `prisma migrate dev`).
- **Never commit `.env` or real database credentials.** Keep `.env` out of Git and only document variable names in `.env.example`.

## Key Data Invariants Enforced at the Database Level
1. **Integer minor units (`*Paise`):** All prices, option deltas, order totals, and payment amounts are `INTEGER` values in INR paise (`>= 0` for prices/totals/amounts; `OrderItem.quantity > 0`).
2. **Immutable order snapshots:** `OrderItem` stores `itemNameSnapshot`, `unitBasePricePaise`, `selectedOptionsSnapshot` (JSON), `quantity`, and `lineTotalPaise`. `OrderItem.menuItemId` uses `ON DELETE SET NULL` so archiving (`isArchived = true`) or deleting a `MenuItem` preserves historical order records.
3. **Database `CHECK` constraints:** Beyond Prisma's schema types, the initial SQL migration enforces:
   - `MenuItem`: `basePricePaise >= 0`, `prepTimeMinutes IS NULL OR prepTimeMinutes >= 0`
   - `MenuOptionGroup`: `minSelect >= 0`, `maxSelect >= 1`, `minSelect <= maxSelect`
   - `Order`: `subtotalPaise >= 0`, `taxPaise >= 0`, `totalPaise >= 0`
   - `OrderItem`: `unitBasePricePaise >= 0`, `quantity > 0`, `lineTotalPaise >= 0`
   - `Payment`: `amountPaise >= 0`
   - `Reservation`: `partySize > 0`, `durationMinutes > 0`, `slotTime ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`
   - `BusinessHours`: `dayOfWeek BETWEEN 0 AND 6`, `HH:mm` format for `openTime` and `closeTime`
   - `CafeSettings`: singleton `id = 1`, `taxRateBps BETWEEN 0 AND 10000`, positive slot/party-size rules
4. **Timezone consistency:** Timestamps (`createdAt`, `updatedAt`, `expiresAt`, `estimatedReadyAt`, etc.) are stored in UTC. `Reservation.reservationDate` and `BlackoutDate.date` use PostgreSQL `DATE` (`@db.Date`) evaluated in `CafeSettings.timezone` (default `Asia/Kolkata`).
5. **Active reservation slot capacity:** Only `CONFIRMED` and `SEATED` reservations count toward `CafeSettings.maxCoversPerSlot`. A partial index (`"Reservation_active_slot_idx"`) optimizes active cover aggregation per `(reservationDate, slotTime)`.

## Fresh Development Database Setup
1. Copy `.env.example` to `.env` (or `apps/api/.env`) and set **development-only** `DATABASE_URL` and `DIRECT_URL` (never point local scripts at production).
2. Generate Prisma Client:
   ```bash
   npm run db:generate
   ```
3. Apply committed migrations to a fresh database:
   ```bash
   npm run db:migrate:deploy
   ```
4. Seed synthetic development data (safe to run repeatedly):
   ```bash
   npm run db:seed
   ```

## Creating Future Schema Migrations
1. Update `apps/api/prisma/schema.prisma`.
2. Run `npm run db:migrate:dev --workspace=@cafe/api -- --name <descriptive_name>` against your **development** database (use `--create-only` if adding custom SQL `CHECK` constraints or partial indexes before applying).
3. Inspect the generated `migration.sql`, apply it, and commit the migration folder.

## Synthetic Seed Policy
- `apps/api/prisma/seed.ts` uses `upsert` operations keyed by deterministic identifiers/unique slugs so repeated runs do not duplicate rows.
- All seeded records represent synthetic placeholder data (`[PLACEHOLDER]` markers, `.test` emails, synthetic phone numbers). Never seed real customer data or production secrets.
- `seed.ts` refuses to run with the default development password if `NODE_ENV=production`.
