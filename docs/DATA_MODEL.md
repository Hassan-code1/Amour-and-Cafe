# Data Model — V1 Relational Schema (Supabase PostgreSQL + Prisma)

**Status:** Locked to **Supabase PostgreSQL with Prisma**. No parallel MongoDB implementation.

## Core Entities & Relationships

- **`AdminUser`**
  - Fields: `id`, `name`, `email` (unique), `passwordHash` (argon2), `role` (`OWNER` | `STAFF`), `isActive`, `lastLoginAt`, `createdAt`, `updatedAt`.
  - Relations: `sessions` (1:N `AdminSession`), `auditLogs` (1:N `AuditLog`).
- **`AdminSession`**
  - Fields: `id`, `userId` (FK `onDelete: Cascade`), `tokenHash` (unique SHA-256 of session cookie secret), `expiresAt`, `revokedAt` (nullable), `createdAt`.
  - Purpose: Instant server-side session revocation on logout, password reset, or user deactivation.
- **`MenuCategory`**
  - Fields: `id`, `name`, `slug` (unique), `description` (optional), `sortOrder`, `isActive`, `createdAt`, `updatedAt`.
  - Relations: `items` (1:N `MenuItem`).
- **`MenuItem`**
  - Fields: `id`, `categoryId` (FK), `name`, `slug` (unique), `description`, `basePricePaise` (int >= 0), `imageUrl` (nullable), `imageAlt`, `dietaryTags` (string[]), `allergens` (string[]), `prepTimeMinutes` (int, nullable), `isAvailable` (bool), `isFeatured` (bool), `isArchived` (bool, soft delete), `sortOrder`, `createdAt`, `updatedAt`.
  - Relations: `category` (N:1), `optionGroups` (1:N `MenuOptionGroup`).
- **`MenuOptionGroup`**
  - Fields: `id`, `menuItemId` (FK `onDelete: Cascade`), `name` (e.g., Size, Milk), `isRequired` (bool), `minSelect` (int >= 0), `maxSelect` (int >= 1), `sortOrder`.
  - Relations: `options` (1:N `MenuOption`).
- **`MenuOption`**
  - Fields: `id`, `optionGroupId` (FK `onDelete: Cascade`), `name`, `priceDeltaPaise` (int), `isAvailable` (bool), `sortOrder`.
- **`Order`**
  - Fields: `id`, `orderNumber` (unique human-readable ref, e.g. `ORD-YYYYMMDD-XXXX`), `trackingToken` (unique unguessable 32+ char token), `fulfilmentType` (`PICKUP` | `DINE_IN`), `tableLabel` (nullable string for dine-in), `customerName`, `customerPhone` (normalized E.164/local), `notes` (nullable), `status` (`PENDING` | `CONFIRMED` | `PREPARING` | `READY` | `COMPLETED` | `CANCELLED`), `paymentMethod` (`PAY_AT_COUNTER`), `paymentStatus` (`UNPAID` | `PAID` | `WAIVED` | `REFUNDED`), `subtotalPaise` (int), `taxPaise` (int), `totalPaise` (int), `estimatedReadyAt` (nullable DateTime), `createdAt`, `updatedAt`.
  - Relations: `items` (1:N `OrderItem`), `payments` (1:N `Payment`).
  - *Note:* Guest contact is stored as a snapshot directly on `Order` (no `CustomerContact` account table in V1).
- **`OrderItem`**
  - Fields: `id`, `orderId` (FK `onDelete: Cascade`), `menuItemId` (nullable FK `onDelete: SetNull` so menu edits/archives never break historical orders), `itemNameSnapshot`, `unitBasePricePaise` (int), `selectedOptionsSnapshot` (JSON array of `{ groupName, optionName, priceDeltaPaise }`), `quantity` (int > 0), `lineTotalPaise` (int).
- **`Payment`** *(V1 counter settlement record + V2 gateway-ready)*
  - Fields: `id`, `orderId` (FK `onDelete: Restrict`), `provider` (`COUNTER` | `RAZORPAY`), `providerOrderId` (nullable), `providerPaymentId` (nullable, unique), `idempotencyKey` (nullable, unique), `amountPaise` (int), `currency` (`INR`), `status` (`PENDING` | `CAPTURED` | `FAILED` | `REFUNDED`), `verifiedAt` (nullable), `createdAt`, `updatedAt`.
- **`Reservation`**
  - Fields: `id`, `confirmationCode` (unique human-readable ref, e.g. `RES-XXXXXX`), `trackingToken` (unique unguessable token), `reservationDate` (date string `YYYY-MM-DD` or `@db.Date` in cafe timezone), `slotTime` (`HH:mm` string in cafe timezone), `durationMinutes` (int snapshot), `partySize` (int > 0), `customerName`, `customerPhone`, `specialRequests` (nullable, staff-restricted), `status` (`CONFIRMED` | `SEATED` | `COMPLETED` | `CANCELLED` | `NO_SHOW`), `cancelledAt` (nullable), `createdAt`, `updatedAt`.
  - *Capacity model (V1):* Active reservations (`status IN ('CONFIRMED', 'SEATED')`) for `(reservationDate, slotTime)` are summed inside a transaction locked via `pg_advisory_xact_lock` and compared against `CafeSettings.maxCoversPerSlot`.
- **`BusinessHours`**
  - Fields: `id`, `dayOfWeek` (`0..6`, unique), `isOpen` (bool), `openTime` (`HH:mm`), `closeTime` (`HH:mm`).
- **`BlackoutDate`**
  - Fields: `id`, `date` (`@db.Date`, unique), `reason` (nullable), `ordersBlocked` (bool), `reservationsBlocked` (bool), `createdAt`.
- **`CafeSettings`** *(single-row singleton config)*
  - Fields: `id`, `cafeName`, `tagline`, `storyCopy`, `address`, `phone`, `email`, `mapUrl`, `timezone` (default `Asia/Kolkata`), `currency` (`INR`), `taxRateBps` (int), `pricesIncludeTax` (bool), `pickupEnabled` (bool), `dineInEnabled` (bool), `pickupLeadTimeMinutes` (int), `slotIntervalMinutes` (int), `slotDurationMinutes` (int), `maxCoversPerSlot` (int), `maxPartySize` (int), `bookingAdvanceDays` (int), `minBookingNoticeMinutes` (int), `cancellationCutoffMinutes` (int), `updatedAt`.
- **`AuditLog`**
  - Fields: `id`, `actorUserId` (nullable FK `onDelete: SetNull`), `action` (string), `targetType` (string), `targetId` (string), `metadata` (JSON — sanitized; never store full phone numbers, passwords, tokens, or secrets), `createdAt`.

## Critical Invariants & Constraints
1. **Integer minor units only:** All money values stored in integer paise (`*Paise`), never floats.
2. **Database CHECK constraints:** Enforce `quantity > 0`, `partySize > 0`, `basePricePaise >= 0`, `minSelect <= maxSelect` via migration SQL constraints.
3. **Historical immutability:** `OrderItem` snapshots purchased name, base price, options, and line total; `MenuItem` uses `isArchived` soft-delete and `SetNull` on `OrderItem`.
4. **Transactional booking guard:** Reservation creation acquires `pg_advisory_xact_lock` on `(reservationDate, slotTime)` inside `prisma.$transaction` before summing active covers and inserting.
5. **Indexes:** `(status, createdAt)` on `Order`; `(reservationDate, slotTime, status)` on `Reservation`; `(categoryId, isArchived, isAvailable, sortOrder)` on `MenuItem`; `(expiresAt)` on `AdminSession`; `(createdAt)` on `AuditLog`.
