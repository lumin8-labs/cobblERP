import { headers } from 'next/headers';
import { auth } from '@repo/auth';
import { and, db, eq, member } from '@repo/db';
import { canManageIntegrations } from '../integrations/roles';

export interface SecretAccess {
  userId: string;
  organizationId: string;
  role: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export type SecretAccessResult =
  | { ok: true; access: SecretAccess }
  | { ok: false; status: 401 | 403; error: string };

export async function requireSecretAccess(): Promise<SecretAccessResult> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session?.user) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }

  const organizationId = session.session.activeOrganizationId;
  if (!organizationId) {
    return {
      ok: false,
      status: 403,
      error: 'Select a factory workspace before managing secrets.',
    };
  }

  const [membership] = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(
        eq(member.userId, session.user.id),
        eq(member.organizationId, organizationId)
      )
    )
    .limit(1);

  if (!membership || !canManageIntegrations(membership.role)) {
    return {
      ok: false,
      status: 403,
      error: 'Only workspace owners and admins can manage secrets.',
    };
  }

  const forwardedFor = requestHeaders.get('x-forwarded-for');
  const ipAddress = forwardedFor
    ? forwardedFor.split(',')[0]?.trim() || null
    : requestHeaders.get('x-real-ip');

  return {
    ok: true,
    access: {
      userId: session.user.id,
      organizationId,
      role: membership.role,
      ipAddress,
      userAgent: requestHeaders.get('user-agent'),
    },
  };
}
