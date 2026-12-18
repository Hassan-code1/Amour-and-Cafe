# Skill: Backend API

Use when implementing API endpoints, orders, checkout, reservations, admin actions or integrations.

1. Read `docs/ARCHITECTURE.md`, `docs/SECURITY.md` and `docs/DATA_MODEL.md`.
2. Validate all request data on the server.
3. Treat client values as untrusted, especially prices, totals, roles and statuses.
4. Enforce authorization at the endpoint/service layer.
5. Use transactions for multi-record order and reservation operations.
6. Make payment webhook processing verifiable and idempotent.
7. Add rate limits to abuse-prone endpoints.
8. Return consistent errors without leaking secrets or internal stack traces.
9. Add tests for success, validation failure, authorization failure and concurrency-sensitive behavior.
