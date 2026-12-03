---
name: drizzle-neon
description: 'Use for CobblERP database schema changes, Drizzle migrations, Neon connection work, tenancy indexes, or migration-history repair.'
metadata:
  namespace: cobbl-erp
---

# Drizzle + Neon

Postgres schema lives in `packages/db/src/schema/`; the app connects through `@repo/db` using the Neon HTTP driver.

## Workflow for schema changes

1. Edit the schema file and export it from `packages/db/src/schema/index.ts`.
2. Build the package so consumers see new types:
   ```bash
   pnpm --filter @repo/db build
   ```
3. Generate a migration:
   ```bash
   pnpm --filter @repo/db db:generate
   ```
4. Apply it:
   ```bash
   pnpm db:migrate
   ```
5. Rebuild and run `pnpm check-types` / tests.

Never use `db:push` for changes that should be tracked; it leaves migration history empty.

## Tenancy

- Tenant tables include `organizationId` with a FK to `organization.id` (`onDelete: 'cascade'`).
- Use composite unique indexes, e.g. `(organizationId, styleCode)`.
- Add an index on `organizationId` for lookup-heavy tables.
- Never query a tenant table without an organization filter.

## Migration-history gotcha

If a database was created with `db:push`, `drizzle.__drizzle_migrations` is empty and `db:migrate` will replay `0000`, failing on existing tables.

Repair procedure:
1. Compare the live schema to the latest applied migration.
2. Insert one baseline row into `drizzle.__drizzle_migrations` using that migration's `when` value from `drizzle/meta/_journal.json` and its SHA-256 file hash.
3. Run `pnpm db:migrate`; only newer migrations apply.

Do not delete or recreate tables to "fix" migration history.

## Runtime

- `createDb()` lazily wraps Neon HTTP; `db` is a proxy.
- The Neon HTTP driver does not support interactive transactions; use `db.batch` or best-effort writes where needed.
- `.env` is loaded from the repo root when `DATABASE_URL` is missing.

## Tests

- Use `getTableConfig(table)` to assert columns, defaults, indexes, and unique constraints.
- Unit tests do not need a database.

## Current migrations

`0000`–`0006` create auth/multitenancy, footwear tables, Shoetech, tenant secrets, and the audit tables. All are applied in the shared Neon database.
