import { describe, expect, it, vi } from "vitest";
import {
  resolvePostLoginPath,
  sanitizeCallbackUrl,
  sendSignInOtp,
  signInWithPassword,
  verifySignInOtp,
} from "../../src/lib/flows/signin";
import type { WebAuthClient } from "../../src/lib/flows/types";

function makeClient() {
  return {
    signIn: { email: vi.fn(), emailOtp: vi.fn() },
    emailOtp: { sendVerificationOtp: vi.fn() },
    organization: { listUserInvitations: vi.fn() },
  };
}

const asAuth = (client: ReturnType<typeof makeClient>) =>
  client as unknown as WebAuthClient;

describe("sign-in flow", () => {
  it("signs in with password and trims the email", async () => {
    const client = makeClient();
    client.signIn.email.mockResolvedValue({ data: { token: "t" } });

    const result = await signInWithPassword(asAuth(client), {
      email: " operator@factory.com ",
      password: "CobblERP2026",
    });

    expect(result.ok).toBe(true);
    expect(client.signIn.email).toHaveBeenCalledWith({
      email: "operator@factory.com",
      password: "CobblERP2026",
    });
  });

  it("returns the auth error for invalid credentials", async () => {
    const client = makeClient();
    client.signIn.email.mockResolvedValue({
      error: { message: "Invalid email or password" },
    });

    const result = await signInWithPassword(asAuth(client), {
      email: "operator@factory.com",
      password: "wrong",
    });

    expect(result).toEqual({
      ok: false,
      message: "Invalid email or password",
    });
  });

  it("requests a sign-in OTP", async () => {
    const client = makeClient();
    client.emailOtp.sendVerificationOtp.mockResolvedValue({ data: {} });

    const result = await sendSignInOtp(asAuth(client), " operator@factory.com ");

    expect(result.ok).toBe(true);
    expect(client.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({
      email: "operator@factory.com",
      type: "sign-in",
    });
  });

  it("verifies an OTP with and without a display name", async () => {
    const client = makeClient();
    client.signIn.emailOtp.mockResolvedValue({ data: {} });

    await verifySignInOtp(asAuth(client), {
      email: "operator@factory.com",
      otp: "123456",
    });
    expect(client.signIn.emailOtp).toHaveBeenLastCalledWith({
      email: "operator@factory.com",
      otp: "123456",
    });

    await verifySignInOtp(asAuth(client), {
      email: "operator@factory.com",
      otp: "123456",
      name: " Amina ",
    });
    expect(client.signIn.emailOtp).toHaveBeenLastCalledWith({
      email: "operator@factory.com",
      otp: "123456",
      name: "Amina",
    });
  });
});

describe("sanitizeCallbackUrl", () => {
  it("allows same-origin relative paths only", () => {
    expect(sanitizeCallbackUrl("/settings?tab=billing")).toBe(
      "/settings?tab=billing"
    );
    expect(sanitizeCallbackUrl("//evil.example.com")).toBeNull();
    expect(sanitizeCallbackUrl("https://evil.example.com")).toBeNull();
    expect(sanitizeCallbackUrl(null)).toBeNull();
  });
});

describe("resolvePostLoginPath", () => {
  it("respects a safe callbackUrl without checking invitations", async () => {
    const client = makeClient();

    const path = await resolvePostLoginPath(
      asAuth(client),
      "/accept-invitation?id=inv-1"
    );

    expect(path).toBe("/accept-invitation?id=inv-1");
    expect(client.organization.listUserInvitations).not.toHaveBeenCalled();
  });

  it("routes to the invitation page when pending invitations exist", async () => {
    const client = makeClient();
    client.organization.listUserInvitations.mockResolvedValue({
      data: [
        {
          id: "inv-1",
          organizationId: "org-1",
          status: "pending",
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        },
      ],
    });

    const path = await resolvePostLoginPath(asAuth(client), null);

    expect(path).toBe("/accept-invitation");
  });

  it("falls back to the home page when there are no invitations", async () => {
    const client = makeClient();
    client.organization.listUserInvitations.mockResolvedValue({ data: [] });

    const path = await resolvePostLoginPath(asAuth(client), null);

    expect(path).toBe("/");
  });

  it("does not block sign-in when invitation lookup fails", async () => {
    const client = makeClient();
    client.organization.listUserInvitations.mockRejectedValue(
      new Error("network down")
    );

    const path = await resolvePostLoginPath(asAuth(client), null);

    expect(path).toBe("/");
  });
});
