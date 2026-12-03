---
name: tenant-secrets
description: 'Use when storing, reading, rotating, or auditing tenant credentials and API keys (Shoetech, future connectors), or when touching SECRETS_MASTER_KEYS.'
metadata:
  namespace: cobbl-erp
---

# Tenant Secrets

Every tenant credential must go through `@repo/secrets` and the `organization_secrets` table. Never add plaintext credential columns.

## Two secret classes

1. **Platform secrets** — one per deployment, host env only:
   - `DATABASE_URL`
   - `BETTER_AUTH_SECRET`
   - `SECRETS_MASTER_KEYS` (JSON map of key ID → base64 32-byte key)
   - `SECRETS_ACTIVE_KEY_VERSION`
   - `RESEND_API_KEY` (optional in dev)
2. **Tenant secrets** — per organization, encrypted in Postgres.

## Crypto (`packages/secrets`)

- AES-256-GCM envelope encryption: a random data key encrypts the value; the data key is wrapped by the active master key.
- AAD is `organizationId:kind:name`, binding a ciphertext to its tenant and field.
- Payload format: `sv1:<keyId>:<wrapIv>:<wrapTag>:<wrappedDek>:<dataIv>:<dataTag>:<ciphertext>`.
- APIs: `parseMasterKeys`, `getActiveKeyId` (via parsed set), `encryptSecretValue`, `decryptSecretValue`, `rewrapSecretValue`, `getPayloadKeyId`, `generateMasterKey`.
- Never fall back to `BETTER_AUTH_SECRET` for encryption.

## Storage (`apps/web/src/lib/secrets/store.ts`)

- `upsertSecret`, `readSecretValue`, `deleteSecret`, `listSecretMetadata`.
- Every function requires `organizationId`; do not accept it from the browser.
- `organization_secrets` has a unique `(organizationId, kind, name)` and a version counter.
- `organization_secret_events` records `created|updated|used|deleted|rotated|access_denied` with actor/IP/user-agent; never store secret values.
- Return metadata only (`hasPassword`, version, timestamps) — never plaintext.

## Access

- `apps/web/src/lib/secrets/access.ts` (`requireSecretAccess`) requires an active organization and `owner`/`admin`.
- Log denied attempts with `recordAccessDenied` when the organization is known.

## Operations

```bash
pnpm secrets:keygen                 # generate a key entry (do not commit)
pnpm secrets:rotate --from=v1 --to=v2 [--dry-run]
```

- Add the new key to `SECRETS_MASTER_KEYS` before rotating.
- After rotation, switch `SECRETS_ACTIVE_KEY_VERSION`, verify, then retire the old key.
- Back up the master key map securely; losing it makes tenant secrets unrecoverable.
- `apps/web/src/instrumentation.ts` validates env at startup; production fails fast.

## Rules

- No credentials in logs, error messages, API responses, or analytics.
- Shoetech uses `kind = "shoetech-oracle"`, `name = "password"`, referenced by `shoetech_connections.secret_id`.
- Do not reintroduce a `password_ciphertext`-style column.
