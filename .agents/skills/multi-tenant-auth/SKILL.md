---
name: multi-tenant-auth
description: 'Use when changing authentication, organizations/tenants, membership roles, invitations, sessions, or tenant scoping in CobblERP.'
metadata:
  namespace: cobbl-erp
---

# Multi-tenant Auth

Authentication is Better Auth, configured once in `packages/auth/src/server.ts` and shared by the web app and API.

## Layout

- `packages/auth` — Better Auth server, email OTP, organization plugin, bearer tokens, invitation emails.
- `packages/db/src/schema/auth.ts` — `user`, `session`, `account`, `verification`, `organization`, `member`, `invitation`.
- `apps/web/src/lib/auth-client.ts` — browser client with `emailOTPClient`, `organizationClient`, inferred fields.
- `apps/web/src/lib/flows/` — testable sign-up, sign-in, password-reset, and invitation flows.
- `apps/web/src/app/api/auth/[...all]/route.ts` — mounts Better Auth handlers.
- `apps/web/src/app/api/users/route.ts` — session-aware user/member listing.

## Tenant rules (critical)

- The tenant is always `session.session.activeOrganizationId`.
- **Never** accept an organization ID from a request body for authorization decisions.
- Verify membership before acting:
  ```ts
  const [membership] = await db.select({ role: member.role }).from(member)
    .where(and(eq(member.userId, userId), eq(member.organizationId, orgId)))
    .limit(1);
  ```
- Sensitive operations require `owner` or `admin`; use `canManageIntegrations` in `apps/web/src/lib/integrations/roles.ts` as the existing role predicate.
- Every tenant table carries `organizationId` and tenant-scoped unique indexes.

## Invitations

- Owner/admin invites with `organization.inviteMember({ email, role })`.
- `sendInvitationEmail` is configured in the organization plugin; it builds `/accept-invitation?id=...`.
- Invitations expire after 7 days.
- `organization.listUserInvitations()` requires a verified email; filter to `status === 'pending'` and non-expired locally.
- Accept flow: `/accept-invitation` page → `acceptInvitation` → `setActive`.
- Sign-in routes users with pending invitations to `/accept-invitation` unless a callback URL is present.

## Gotchas

- `organization.list()` may return `metadata` as a raw JSON string; parse defensively.
- `organization.update({ data: { metadata }, organizationId })` is the supported way to update metadata.
- Do not use Carbon `HeaderContainer` render props in auth pages; it remounts forms and loses focus.
- Flow logic must stay out of components where possible so it can be unit-tested with mocked clients.

## Verify

```bash
pnpm --filter @repo/web test
pnpm --filter @repo/web check-types
pnpm --filter @repo/auth test
```
