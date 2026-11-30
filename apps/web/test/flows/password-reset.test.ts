import { describe, expect, it, vi } from "vitest";
import {
  checkResetOtp,
  requestPasswordReset,
  resetPassword,
} from "../../src/lib/flows/password-reset";
import type { WebAuthClient } from "../../src/lib/flows/types";

function makeClient() {
  return {
    emailOtp: {
      requestPasswordReset: vi.fn(),
      checkVerificationOtp: vi.fn(),
      resetPassword: vi.fn(),
    },
  };
}

const asAuth = (client: ReturnType<typeof makeClient>) =>
  client as unknown as WebAuthClient;

describe("password recovery flow", () => {
  it("runs email → OTP check → reset in sequence", async () => {
    const client = makeClient();
    client.emailOtp.requestPasswordReset.mockResolvedValue({ data: {} });
    client.emailOtp.checkVerificationOtp.mockResolvedValue({ data: {} });
    client.emailOtp.resetPassword.mockResolvedValue({ data: {} });

    const requested = await requestPasswordReset(
      asAuth(client),
      " operator@factory.com "
    );
    const checked = await checkResetOtp(asAuth(client), {
      email: "operator@factory.com",
      otp: " 123456 ",
    });
    const reset = await resetPassword(asAuth(client), {
      email: "operator@factory.com",
      otp: "123456",
      password: "NewCobblERP2026",
    });

    expect(requested.ok).toBe(true);
    expect(checked.ok).toBe(true);
    expect(reset.ok).toBe(true);

    expect(client.emailOtp.requestPasswordReset).toHaveBeenCalledWith({
      email: "operator@factory.com",
    });
    expect(client.emailOtp.checkVerificationOtp).toHaveBeenCalledWith({
      email: "operator@factory.com",
      type: "forget-password",
      otp: "123456",
    });
    expect(client.emailOtp.resetPassword).toHaveBeenCalledWith({
      email: "operator@factory.com",
      otp: "123456",
      password: "NewCobblERP2026",
    });
  });

  it("surfaces an invalid reset code", async () => {
    const client = makeClient();
    client.emailOtp.checkVerificationOtp.mockResolvedValue({
      error: { message: "Invalid OTP" },
    });

    const result = await checkResetOtp(asAuth(client), {
      email: "operator@factory.com",
      otp: "000000",
    });

    expect(result).toEqual({ ok: false, message: "Invalid OTP" });
    expect(client.emailOtp.resetPassword).not.toHaveBeenCalled();
  });

  it("surfaces a reset failure", async () => {
    const client = makeClient();
    client.emailOtp.resetPassword.mockResolvedValue({
      error: { message: "Password too weak" },
    });

    const result = await resetPassword(asAuth(client), {
      email: "operator@factory.com",
      otp: "123456",
      password: "weak",
    });

    expect(result).toEqual({ ok: false, message: "Password too weak" });
  });
});
