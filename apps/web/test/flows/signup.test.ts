import { describe, expect, it, vi } from "vitest";
import {
  acceptWorkspaceInvitation,
  createWorkspace,
  loadPendingInvitations,
  registerAccount,
  verifySignupEmail,
} from "../../src/lib/flows/signup";
import type { WebAuthClient } from "../../src/lib/flows/types";

function makeClient() {
  const client = {
    signUp: { email: vi.fn() },
    emailOtp: { verifyEmail: vi.fn() },
    organization: {
      listUserInvitations: vi.fn(),
      create: vi.fn(),
      setActive: vi.fn(),
      acceptInvitation: vi.fn(),
    },
  };
  return client;
}

const asAuth = (client: ReturnType<typeof makeClient>) =>
  client as unknown as WebAuthClient;

describe("sign-up flow", () => {
  it("registers an account with trimmed values", async () => {
    const client = makeClient();
    client.signUp.email.mockResolvedValue({ data: { user: { id: "u1" } } });

    const result = await registerAccount(asAuth(client), {
      name: "  Amina Patel ",
      email: " amina@factory.com ",
      password: "CobblERP2026",
    });

    expect(result.ok).toBe(true);
    expect(client.signUp.email).toHaveBeenCalledWith({
      name: "Amina Patel",
      email: "amina@factory.com",
      password: "CobblERP2026",
    });
  });

  it("returns the Better Auth error when registration fails", async () => {
    const client = makeClient();
    client.signUp.email.mockResolvedValue({
      error: { message: "User already exists" },
    });

    const result = await registerAccount(asAuth(client), {
      name: "Amina",
      email: "amina@factory.com",
      password: "CobblERP2026",
    });

    expect(result).toEqual({ ok: false, message: "User already exists" });
  });

  it("verifies the email OTP with trimmed input", async () => {
    const client = makeClient();
    client.emailOtp.verifyEmail.mockResolvedValue({ data: {} });

    const result = await verifySignupEmail(asAuth(client), {
      email: " amina@factory.com ",
      otp: " 123456 ",
    });

    expect(result.ok).toBe(true);
    expect(client.emailOtp.verifyEmail).toHaveBeenCalledWith({
      email: "amina@factory.com",
      otp: "123456",
    });
  });

  it("keeps only pending, unexpired invitations", async () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const client = makeClient();
    client.organization.listUserInvitations.mockResolvedValue({
      data: [
        {
          id: "inv-pending",
          organizationId: "org-1",
          organizationName: "Northampton Works",
          status: "pending",
          expiresAt: "2026-01-05T00:00:00.000Z",
        },
        {
          id: "inv-accepted",
          organizationId: "org-2",
          status: "accepted",
          expiresAt: "2026-01-05T00:00:00.000Z",
        },
        {
          id: "inv-expired",
          organizationId: "org-3",
          status: "pending",
          expiresAt: "2025-12-01T00:00:00.000Z",
        },
      ],
    });

    const result = await loadPendingInvitations(asAuth(client), now);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.map((invitation) => invitation.id)).toEqual([
        "inv-pending",
      ]);
    }
  });

  it("creates a workspace and activates it", async () => {
    const client = makeClient();
    client.organization.create.mockResolvedValue({
      data: { id: "org-1", name: "Northampton Goodyear Works" },
    });
    client.organization.setActive.mockResolvedValue({ data: {} });

    const result = await createWorkspace(asAuth(client), {
      name: "  Northampton Goodyear Works  ",
    });

    expect(result).toEqual({
      ok: true,
      data: { id: "org-1", name: "Northampton Goodyear Works" },
    });
    expect(client.organization.create).toHaveBeenCalledWith({
      name: "Northampton Goodyear Works",
      slug: expect.stringMatching(/^northampton-goodyear-works-[a-z0-9]{4}$/),
    });
    expect(client.organization.setActive).toHaveBeenCalledWith({
      organizationId: "org-1",
    });
  });

  it("rejects a too-short workspace name before calling the API", async () => {
    const client = makeClient();
    const result = await createWorkspace(asAuth(client), { name: " A " });

    expect(result.ok).toBe(false);
    expect(client.organization.create).not.toHaveBeenCalled();
  });

  it("surfaces workspace creation errors instead of ignoring them", async () => {
    const client = makeClient();
    client.organization.create.mockResolvedValue({
      error: { message: "Slug is already taken" },
    });

    const result = await createWorkspace(asAuth(client), {
      name: "Duplicate Works",
    });

    expect(result).toEqual({ ok: false, message: "Slug is already taken" });
    expect(client.organization.setActive).not.toHaveBeenCalled();
  });

  it("accepts an invitation and activates the invited organization", async () => {
    const client = makeClient();
    client.organization.acceptInvitation.mockResolvedValue({
      data: { member: { organizationId: "org-9" } },
    });
    client.organization.setActive.mockResolvedValue({ data: {} });

    const result = await acceptWorkspaceInvitation(asAuth(client), "inv-1");

    expect(result).toEqual({ ok: true, data: { organizationId: "org-9" } });
    expect(client.organization.acceptInvitation).toHaveBeenCalledWith({
      invitationId: "inv-1",
    });
    expect(client.organization.setActive).toHaveBeenCalledWith({
      organizationId: "org-9",
    });
  });
});
