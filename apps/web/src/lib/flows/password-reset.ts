import {
  toErrorMessage,
  unwrap,
  type AuthResponseLike,
  type FlowResult,
  type WebAuthClient,
} from "./types";

export async function requestPasswordReset(
  client: WebAuthClient,
  email: string
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.emailOtp.requestPasswordReset({
      email: email.trim(),
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Unable to send password reset code.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to send password reset code."),
    };
  }
}

export async function checkResetOtp(
  client: WebAuthClient,
  input: { email: string; otp: string }
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.emailOtp.checkVerificationOtp({
      email: input.email.trim(),
      type: "forget-password",
      otp: input.otp.trim(),
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Invalid or expired reset code.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to verify the reset code."),
    };
  }
}

export async function resetPassword(
  client: WebAuthClient,
  input: { email: string; otp: string; password: string }
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.emailOtp.resetPassword({
      email: input.email.trim(),
      otp: input.otp.trim(),
      password: input.password,
    })) as AuthResponseLike<unknown>;
    return unwrap(
      response,
      "Unable to reset your password. Request a new code and try again."
    );
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to reset your password."),
    };
  }
}
