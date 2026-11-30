import { validateEmail } from "../validation";
import {
  toErrorMessage,
  unwrap,
  type AuthResponseLike,
  type FlowResult,
  type WebAuthClient,
} from "./types";

export const INVITABLE_ROLES = ["member", "admin"] as const;
export type InvitableRole = (typeof INVITABLE_ROLES)[number];

export interface OrganizationInvitation {
  id: string;
  organizationId: string;
  organizationName?: string;
  email?: string;
  role?: string;
  status?: string;
  inviterId?: string;
  expiresAt: string | Date;
}

export function isPendingInvitation(
  invitation: OrganizationInvitation | null | undefined,
  now: Date = new Date()
): boolean {
  if (!invitation?.id) return false;
  if (invitation.status && invitation.status !== "pending") return false;
  const expiresAt = new Date(invitation.expiresAt).getTime();
  if (Number.isNaN(expiresAt)) return true;
  return expiresAt > now.getTime();
}

export function filterPendingInvitations(
  invitations: OrganizationInvitation[] | null | undefined,
  now: Date = new Date()
): OrganizationInvitation[] {
  return (invitations ?? []).filter((invitation) =>
    isPendingInvitation(invitation, now)
  );
}

export async function inviteMember(
  client: WebAuthClient,
  input: { email: string; role: InvitableRole | string }
): Promise<FlowResult<OrganizationInvitation>> {
  const emailError = validateEmail(input.email);
  if (emailError) {
    return { ok: false, message: emailError };
  }
  if (!INVITABLE_ROLES.includes(input.role as InvitableRole)) {
    return { ok: false, message: "Choose either the member or admin role." };
  }

  try {
    const response = (await client.organization.inviteMember({
      email: input.email.trim(),
      role: input.role as InvitableRole,
    })) as AuthResponseLike<OrganizationInvitation>;
    return unwrap(response, "Unable to send the invitation.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to send the invitation."),
    };
  }
}

export async function listOrganizationInvitations(
  client: WebAuthClient,
  organizationId: string
): Promise<FlowResult<OrganizationInvitation[]>> {
  try {
    const response = (await client.organization.listInvitations({
      query: { organizationId },
    })) as AuthResponseLike<OrganizationInvitation[]>;
    const result = unwrap(response, "Unable to load workspace invitations.");
    if (!result.ok) return result;
    return {
      ok: true,
      data: filterPendingInvitations(result.data ?? []),
    };
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(
        error,
        "Unable to load workspace invitations."
      ),
    };
  }
}

export async function cancelInvitation(
  client: WebAuthClient,
  invitationId: string
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.organization.cancelInvitation({
      invitationId,
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Unable to cancel the invitation.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to cancel the invitation."),
    };
  }
}

export async function acceptInvitation(
  client: WebAuthClient,
  invitationId: string
): Promise<FlowResult<{ organizationId?: string }>> {
  try {
    const response = (await client.organization.acceptInvitation({
      invitationId,
    })) as AuthResponseLike<{
      member?: { organizationId?: string };
      invitation?: { organizationId?: string };
    }>;
    const result = unwrap(response, "Unable to accept the invitation.");
    if (!result.ok) return result;

    const organizationId =
      result.data?.member?.organizationId ??
      result.data?.invitation?.organizationId;

    if (organizationId) {
      const activated = (await client.organization.setActive({
        organizationId,
      })) as AuthResponseLike<unknown>;
      const activation = unwrap(
        activated,
        "Invitation accepted but the workspace could not be activated."
      );
      if (!activation.ok) return activation;
    }

    return { ok: true, data: { organizationId } };
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to accept the invitation."),
    };
  }
}

export async function rejectInvitation(
  client: WebAuthClient,
  invitationId: string
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.organization.rejectInvitation({
      invitationId,
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Unable to decline the invitation.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to decline the invitation."),
    };
  }
}

export async function getInvitation(
  client: WebAuthClient,
  invitationId: string
): Promise<
  FlowResult<OrganizationInvitation & { inviterEmail?: string }>
> {
  try {
    const response = (await client.organization.getInvitation({
      query: { id: invitationId },
    })) as AuthResponseLike<
      OrganizationInvitation & { inviterEmail?: string }
    >;
    return unwrap(response, "Unable to load this invitation.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to load this invitation."),
    };
  }
}
