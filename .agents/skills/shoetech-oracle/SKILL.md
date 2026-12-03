---
name: shoetech-oracle
description: 'Use when working on the Shoetech Oracle connection, connection tests, the temporary SQL console, or read-only Oracle querying.'
metadata:
  namespace: cobbl-erp
---

# Shoetech Oracle (read-only)

Shoetech is a read-only Oracle integration, configured per workspace in Settings → Shoetech DB.

## Stack

- Driver: `oracledb` in thin mode (no Instant Client).
- Externalized in `apps/web/next.config.ts` via `serverExternalPackages: ['oracledb']`.
- Routes:
  - `GET/PUT/DELETE /api/integrations/shoetech`
  - `POST /api/integrations/shoetech/test`
  - `POST /api/integrations/shoetech/query`
- All routes use `export const runtime = 'nodejs'` and `requireSecretAccess()` (owner/admin).

## Connection

- Metadata lives in `shoetech_connections` (host, port, service name, username, enabled, status).
- The password lives in `organization_secrets`; the connection stores `secret_id`.
- Connect string: `host:port/serviceName`.
- `connectTimeout` is 10s; statement `callTimeout` is 15s.

## Read-only enforcement

Layers, keep all of them:

1. Only a `SELECT` or `WITH … SELECT` statement is accepted (`apps/web/src/lib/integrations/sql-guard.ts`).
2. Reject multiple statements, DML/DDL, PL/SQL, `EXECUTE`, and `FOR UPDATE`.
3. Run `SET TRANSACTION READ ONLY` before executing, then roll back.
4. Cap rows at 200 and SQL length at 10k.
5. Recommend an Oracle account with `SELECT`-only grants.

## Settings UI

- `apps/web/src/components/settings/ShoetechPanel.tsx`, tab `shoetech` in Settings.
- Test connection shows the Oracle server version.
- The SQL console is explicitly temporary; replace it with sync/mapping when Shoetech import lands.
- `SHOETECH_ALLOWED_HOSTS` is an optional comma-separated allowlist (entries also allow subdomains).

## Gotchas

- `listUserInvitations`-style verified-email requirements do not apply here, but owner/admin gating does.
- Do not pass credentials from the browser to the query endpoint; it only uses the stored secret.
- Treat host validation as SSRF-sensitive; keep the allowlist option and owner/admin restriction.

## Verify

```bash
pnpm --filter @repo/web test test/integrations
pnpm --filter @repo/web check-types
pnpm --filter @repo/web build
```
A real Oracle instance is required for an end-to-end connection test; unit tests mock `oracledb`.
