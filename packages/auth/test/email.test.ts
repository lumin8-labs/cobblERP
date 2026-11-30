import { afterEach, describe, expect, it, vi } from "vitest";
import {
  sendAuthOtpEmail,
  sendOrganizationInvitationEmail,
} from "../src/email";

describe("sendAuthOtpEmail", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalResendKey = process.env.RESEND_API_KEY;
  const originalDevLog = process.env.AUTH_DEV_LOG_OTP;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalResendKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = originalResendKey;
    }
    if (originalDevLog === undefined) {
      delete process.env.AUTH_DEV_LOG_OTP;
    } else {
      process.env.AUTH_DEV_LOG_OTP = originalDevLog;
    }
    vi.restoreAllMocks();
  });

  it("logs the OTP to the console when no Resend key is configured", async () => {
    process.env.NODE_ENV = "test";
    delete process.env.RESEND_API_KEY;
    delete process.env.AUTH_DEV_LOG_OTP;

    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await sendAuthOtpEmail({
      email: "operator@factory.com",
      otp: "123456",
      type: "sign-in",
    });

    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toContain("otp=123456");
    expect(info.mock.calls[0][0]).toContain("operator@factory.com");
  });

  it("skips delivery in production when email is not configured", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.RESEND_API_KEY;
    delete process.env.AUTH_DEV_LOG_OTP;

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await sendAuthOtpEmail({
      email: "operator@factory.com",
      otp: "654321",
      type: "forget-password",
    });

    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("treats placeholder Resend keys as unconfigured", async () => {
    process.env.NODE_ENV = "test";
    process.env.RESEND_API_KEY = "re_xxxxxxxxxxxxxxxxxxxxxxxxxx";

    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await sendAuthOtpEmail({
      email: "operator@factory.com",
      otp: "111111",
      type: "email-verification",
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledTimes(1);
  });
});

describe("sendOrganizationInvitationEmail", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalResendKey = process.env.RESEND_API_KEY;
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const originalDevLog = process.env.AUTH_DEV_LOG_OTP;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalResendKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = originalResendKey;
    }
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
    if (originalDevLog === undefined) {
      delete process.env.AUTH_DEV_LOG_OTP;
    } else {
      process.env.AUTH_DEV_LOG_OTP = originalDevLog;
    }
    vi.restoreAllMocks();
  });

  it("logs the accept link in development without a Resend key", async () => {
    process.env.NODE_ENV = "test";
    delete process.env.RESEND_API_KEY;
    delete process.env.AUTH_DEV_LOG_OTP;
    process.env.NEXT_PUBLIC_APP_URL = "https://app.cobblerp.test/";

    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await sendOrganizationInvitationEmail({
      email: "teammate@factory.com",
      organizationName: "Northampton Goodyear Works",
      inviterName: "Amina Patel",
      role: "member",
      invitationId: "inv_123",
    });

    expect(info).toHaveBeenCalledTimes(1);
    const message = String(info.mock.calls[0][0]);
    expect(message).toContain("teammate@factory.com");
    expect(message).toContain(
      "https://app.cobblerp.test/accept-invitation?id=inv_123"
    );
  });

  it("warns in production when email is not configured", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.RESEND_API_KEY;
    delete process.env.AUTH_DEV_LOG_OTP;

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await sendOrganizationInvitationEmail({
      email: "teammate@factory.com",
      organizationName: "Northampton Goodyear Works",
      inviterName: "Amina Patel",
      role: "admin",
      invitationId: "inv_456",
    });

    expect(info).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("delivers the invitation through Resend when configured", async () => {
    process.env.NODE_ENV = "production";
    process.env.RESEND_API_KEY = "re_live_key_123";
    process.env.NEXT_PUBLIC_APP_URL = "https://app.cobblerp.test";

    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true } as Response);

    await sendOrganizationInvitationEmail({
      email: "teammate@factory.com",
      organizationName: "Northampton Goodyear Works",
      inviterName: "Amina Patel",
      role: "member",
      invitationId: "inv_789",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const body = JSON.parse(String(init?.body));
    expect(body.to).toEqual(["teammate@factory.com"]);
    expect(body.html).toContain(
      "https://app.cobblerp.test/accept-invitation?id=inv_789"
    );
    expect(info).not.toHaveBeenCalled();
  });
});
