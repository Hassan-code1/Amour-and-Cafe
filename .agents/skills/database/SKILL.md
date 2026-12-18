# Skill: Database and Data Modeling

Use when designing schema, migrations, queries, indexes or seed data.

1. Confirm the user flow and data lifecycle before creating tables.
2. Read `docs/DATA_MODEL.md` and `docs/SECURITY.md`.
3. Use integer minor units for money; never floating point.
4. Snapshot purchased item names/prices/options on order lines.
5. Define constraints for unique references, valid states and relationships.
6. Design reservation concurrency protection before implementing availability.
7. Use migrations; do not modify production schema manually.
8. Seed synthetic development data only.
9. Document backup and restore assumptions.
