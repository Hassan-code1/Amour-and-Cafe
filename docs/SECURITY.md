# Security and Privacy Checklist

- [ ] Admin authentication and server-side role authorization (`OWNER`, `STAFF`) on every privileged endpoint.
- [ ] Secure, HTTP-only, `SameSite=Lax` (same-origin) or `SameSite=None; Secure` (split-origin) session cookies backed by revocable `AdminSession` records.
- [ ] Password hashing with `argon2` (`argon2id`), minimum password policy, and safe first-owner bootstrap (never hardcode default production passwords).
- [ ] Rate limiting and abuse protection for login, public order submission, tracking lookups, and reservation availability/creation.
- [ ] Server-side schema validation (Zod) and safe output encoding.
- [ ] CSRF protection (`Origin`/`Referer` verification + CSRF token if split-origin cookies are used) on state-changing authenticated requests.
- [ ] Restrictive CORS (`FRONTEND_ORIGIN`); never use wildcard `*` origins with `credentials: true`.
- [ ] Secrets only in environment variables/secret manager; never in frontend bundles or Git.
- [ ] Verify payment signatures and webhook authenticity; idempotent event processing *(deferred to V2 when online payments are enabled)*.
- [ ] Transactional booking capacity checks (`pg_advisory_xact_lock`) to prevent double booking.
- [ ] Mask/omit raw customer phone numbers on public tracking responses and never log passwords, session tokens, full phone numbers, or sensitive request bodies.
- [ ] Define data retention/deletion schedule and privacy notice with the business before launch.
- [ ] Automated Supabase/PostgreSQL backups, documented restore test, dependency updates, and error monitoring.
- [ ] Protect admin file uploads (if enabled) by MIME/magic-byte check, max file size, and safe object storage paths.
- [ ] Production HTTPS, `helmet` security headers, and least-privilege database credentials.

Do not claim legal compliance merely because this checklist is complete. Confirm applicable Indian privacy, consumer, tax, and payment obligations with the client and qualified professionals.
