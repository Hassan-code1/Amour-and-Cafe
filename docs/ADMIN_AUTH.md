# Admin Authentication, Sessions & RBAC

## Overview
- **Password hashing:** Argon2id (`argon2.argon2id`, 64 MiB memory, 3 iterations, parallelism 1) via `apps/api/src/lib/password.ts`. Minimum password policy is 12 characters.
- **Sessions:** 256-bit CSPRNG token stored in an HTTP-only cookie (`cafe_admin_session`), hashed with SHA-256 and persisted in PostgreSQL `AdminSession` (`expiresAt`, `revokedAt`).
- **Cookie attributes:**
  - `HttpOnly: true`
  - `SameSite`: `Lax` (`COOKIE_SAME_SITE="lax"`, default for same-origin) or `None` (`COOKIE_SAME_SITE="none"`, split-origin)
  - `Secure`: `true` whenever `NODE_ENV="production"` or `COOKIE_SAME_SITE="none"`
- **CSRF & Origin protection:**
  - All state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) verify `Origin` (or `Referer` origin) against `FRONTEND_ORIGIN`.
  - Authenticated mutations require a matching `Origin`/`Referer`, and when `COOKIE_SAME_SITE="none"` (or when `X-CSRF-Token` is sent) also require double-submit `X-CSRF-Token` matching the `cafe_csrf` cookie via `timingSafeEqual`.
- **Transport & abuse protection:**
  - `helmet()` security headers, restrictive `cors({ origin: FRONTEND_ORIGIN, credentials: true })`, and `100kb` JSON body limit.
  - Strict rate limiter on `POST /api/v1/admin/auth/login` (`LOGIN_RATE_LIMIT_MAX` attempts per `LOGIN_RATE_LIMIT_WINDOW_MS`, returning `429 RATE_LIMITED`).
- **RBAC:**
  - `requireAuth` validates the session cookie against `AdminSession`, checks expiry/revocation and `AdminUser.isActive`, and attaches `req.auth`.
  - `requireRole(...roles)` enforces `OWNER` vs `STAFF` server-side (`403 FORBIDDEN` when unauthorized).
- **Audit logging & redaction:**
  - Sensitive auth/user events (`ADMIN_LOGIN_SUCCESS`, `ADMIN_LOGIN_FAILED`, `ADMIN_LOGOUT`, `ADMIN_USER_CREATED`, `ADMIN_USER_STATUS_UPDATED`, `ADMIN_OWNER_BOOTSTRAPPED`) are recorded in `AuditLog`.
  - Logger and audit metadata helpers automatically redact `password`, `token`, `secret`, `cookie`, `authorization`, `phone`, and `session` fields.

## Endpoints
- `POST /api/v1/admin/auth/login` — Rate-limited login; sets `cafe_admin_session` + `cafe_csrf` cookies.
- `POST /api/v1/admin/auth/logout` — CSRF-checked, authenticated; revokes current `AdminSession` and clears cookies.
- `GET /api/v1/admin/auth/me` — Authenticated (`OWNER` or `STAFF`); returns sanitized current user DTO.
- `GET /api/v1/admin/users` — `OWNER` only; lists admin accounts (sanitized DTOs).
- `POST /api/v1/admin/users` — `OWNER` only; creates a `STAFF` or `OWNER` account.
- `PATCH /api/v1/admin/users/:id/status` — `OWNER` only; activates/deactivates an account and revokes active sessions on deactivation.
- `GET /api/v1/admin/audit-logs` — `OWNER` only; paginated audit log viewer.

## Safe First-Owner Bootstrap (Production & Staging)
Never create a production admin account with a hardcoded password or run the synthetic dev `db:seed` in production.

1. Ensure migrations (`npm run db:migrate:deploy`) have been applied to the target database.
2. Temporarily supply the owner credentials in the shell environment (do not commit to `.env` or Git):
   ```bash
   BOOTSTRAP_OWNER_NAME="Cafe Owner" \
   BOOTSTRAP_OWNER_EMAIL="owner@yourcafe.example" \
   BOOTSTRAP_OWNER_PASSWORD="<strong-unique-12+-char-password>" \
   npm run auth:bootstrap-owner --workspace=@cafe/api
   ```
3. The script validates the password policy (`>= 12` characters), refuses to run if an `OWNER` already exists, hashes the password with Argon2id, creates the `OWNER` user, and writes an `ADMIN_OWNER_BOOTSTRAPPED` `AuditLog` entry without printing credentials.
4. Clear the temporary `BOOTSTRAP_OWNER_*` environment variables after completion.
