import { describe, expect, it, vi } from "vitest";
import {
  acceptInvitation,
  cancelInvitation,
  getInvitation,
  inviteMember,
  listOrganizationInvitations,
  rejectInvitation,
} from "../../src/lib/flows/invitations";
import type { WebAuthClient } from "../../src/lib/flows/types";

function makeClient() {
  return {
    organization: {
      inviteMember: vi.fn(),
      listInvitations: vi.fn(),
      cancelInvitation: vi.fn(),
      acceptInvitation: vi.fn(),
      rejectInvitation: vi.fn(),
      setActive: vi.fn(),
      getInvitation: vi.fn(),
    },
  };
}

const asAuth = (client: ReturnType<typeof makeClient>) =>
  client as unknown as WebAuthClient;

describe("workspace invitations", () => {
  it("rejects an invalid email before calling the API", async () => {
    const client = makeClient();

    const result = await inviteMember(asAuth(client), {
      email: "not-an-email",
      role: "member",
    });

    expect(result.ok).toBe(false);
    expect(client.organization.inviteMember).not.toHaveBeenCalled();
  });

  it("rejects unsupported roles like owner", async () => {
    const client = makeClient();

    const result = await inviteMember(asAuth(client), {
      email: "teammate@factory.com",
      role: "owner",
    });

    expect(result.ok).toBe(false);
    expect(client.organization.inviteMember).not.toHaveBeenCalled();
  });

  it("invites a teammate with the selected role", async () => {
    const client = makeClient();
    client.organization.inviteMember.mockResolvedValue({
      data: { id: "inv-1", organizationId: "org-1" },
    });

    const result = await inviteMember(asAuth(client), {
      email: " teammate@factory.com ",
      role: "admin",
    });

    expect(result.ok).toBe(true);
    expect(client.organization.inviteMember).toHaveBeenCalledWith({
      email: "teammate@factory.com",
      role: "admin",
    });
  });

  it("lists only pending invitations for a workspace", async () => {
    const client = makeClient();
    client.organization.listInvitations.mockResolvedValue({
      data: [
        { id: "a", status: "pending", expiresAt: "2999-01-01T00:00:00.000Z" },
        { id: "b", status: "canceled", expiresAt: "2999-01-01T00:00:00.000Z" },
      ],
    });

    const result = await listOrganizationInvitations(asAuth(client), "org-1");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.map((invitation) => invitation.id)).toEqual(["a"]);
    }
    expect(client.organization.listInvitations).toHaveBeenCalledWith({
      query: { organizationId: "org-1" },
    });
  });

  it("cancels, rejects and loads an invitation with the right identifiers", async () => {
    const client = makeClient();
    client.organization.cancelInvitation.mockResolvedValue({ data: {} });
    client.organization.rejectInvitation.mockResolvedValue({ data: {} });
    client.organization.getInvitation.mockResolvedValue({
      data: { id: "inv-1", organizationName: "Northampton Works" },
    });

    await cancelInvitation(asAuth(client), "inv-1");
    await rejectInvitation(asAuth(client), "inv-2");
    await getInvitation(asAuth(client), "inv-3");

    expect(client.organization.cancelInvitation).toHaveBeenCalledWith({
      invitationId: "inv-1",
    });
    expect(client.organization.rejectInvitation).toHaveBeenCalledWith({
      invitationId: "inv-2",
    });
    expect(client.organization.getInvitation).toHaveBeenCalledWith({
      query: { id: "inv-3" },
    });
  });

  it("accepts and activates the invited organization", async () => {
    const client = makeClient();
    client.organization.acceptInvitation.mockResolvedValue({
      data: { member: { organizationId: "org-42" } },
    });
    client.organization.setActive.mockResolvedValue({ data: {} });

    const result = await acceptInvitation(asAuth(client), "inv-9");

    expect(result).toEqual({ ok: true, data: { organizationId: "org-42" } });
    expect(client.organization.setActive).toHaveBeenCalledWith({
      organizationId: "org-42",
    });
  });

  it("surfaces acceptance errors and does not switch workspace", async () => {
    const client = makeClient();
    client.organization.acceptInvitation.mockResolvedValue({
      error: { message: "Invitation expired" },
    });

    const result = await acceptInvitation(asAuth(client), "inv-9");

    expect(result).toEqual({ ok: false, message: "Invitation expired" });
    expect(client.organization.setActive).not.toHaveBeenCalled();
  });
});
