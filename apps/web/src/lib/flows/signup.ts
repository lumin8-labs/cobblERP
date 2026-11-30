import { toOrganizationSlug } from "../validation";
import {
  acceptInvitation,
  filterPendingInvitations,
  type OrganizationInvitation,
} from "./invitations";
import {
  toErrorMessage,
  unwrap,
  type AuthResponseLike,
  type FlowResult,
  type WebAuthClient,
} from "./types";

export type { OrganizationInvitation };

export async function registerAccount(
  client: WebAuthClient,
  input: { name: string; email: string; password: string }
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.signUp.email({
      name: input.name.trim(),
      email: input.email.trim(),
      password: input.password,
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Unable to create your account.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to create your account."),
    };
  }
}

export async function verifySignupEmail(
  client: WebAuthClient,
  input: { email: string; otp: string }
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.emailOtp.verifyEmail({
      email: input.email.trim(),
      otp: input.otp.trim(),
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Unable to verify your email address.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to verify your email address."),
    };
  }
}

export async function loadPendingInvitations(
  client: WebAuthClient,
  now?: Date
): Promise<FlowResult<OrganizationInvitation[]>> {
  try {
    const response = (await client.organization.listUserInvitations()) as
      | AuthResponseLike<OrganizationInvitation[]>
      | undefined;
    const result = unwrap(response, "Unable to load pending invitations.");
    if (!result.ok) return result;
    return {
      ok: true,
      data: filterPendingInvitations(result.data ?? [], now),
    };
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to load pending invitations."),
    };
  }
}

export async function createWorkspace(
  client: WebAuthClient,
  input: { name: string }
): Promise<FlowResult<{ id: string; name: string }>> {
  const name = input.name.trim();
  if (name.length < 2) {
    return {
      ok: false,
      message: "Enter a workspace name of at least 2 characters.",
    };
  }

  try {
    const created = (await client.organization.create({
      name,
      slug: toOrganizationSlug(name),
    })) as AuthResponseLike<{ id: string; name?: string }>;
    const result = unwrap(created, "Unable to create the workspace.");
    if (!result.ok) return result;

    const id = result.data?.id;
    if (!id) {
      return {
        ok: false,
        message: "The workspace was created without an identifier.",
      };
    }

    const activated = (await client.organization.setActive({
      organizationId: id,
    })) as AuthResponseLike<unknown>;
    const activation = unwrap(
      activated,
      "Workspace created but could not be activated."
    );
    if (!activation.ok) return activation;

    return { ok: true, data: { id, name } };
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to create the workspace."),
    };
  }
}

export async function acceptWorkspaceInvitation(
  client: WebAuthClient,
  invitationId: string
): Promise<FlowResult<{ organizationId?: string }>> {
  return acceptInvitation(client, invitationId);
}
