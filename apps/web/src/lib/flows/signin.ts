import { loadPendingInvitations } from "./signup";
import {
  toErrorMessage,
  unwrap,
  type AuthResponseLike,
  type FlowResult,
  type WebAuthClient,
} from "./types";

export function sanitizeCallbackUrl(
  rawUrl: string | null | undefined
): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith("/") && !rawUrl.startsWith("//")) return rawUrl;
  return null;
}

export async function signInWithPassword(
  client: WebAuthClient,
  input: { email: string; password: string }
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.signIn.email({
      email: input.email.trim(),
      password: input.password,
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Invalid email or password.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Unable to sign in right now."),
    };
  }
}

export async function sendSignInOtp(
  client: WebAuthClient,
  email: string
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: "sign-in",
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Failed to send verification code.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(error, "Failed to send verification code."),
    };
  }
}

export async function verifySignInOtp(
  client: WebAuthClient,
  input: { email: string; otp: string; name?: string }
): Promise<FlowResult<unknown>> {
  try {
    const response = (await client.signIn.emailOtp({
      email: input.email.trim(),
      otp: input.otp.trim(),
      ...(input.name?.trim() ? { name: input.name.trim() } : {}),
    })) as AuthResponseLike<unknown>;
    return unwrap(response, "Invalid or expired verification code.");
  } catch (error) {
    return {
      ok: false,
      message: toErrorMessage(
        error,
        "Unable to verify the sign-in code."
      ),
    };
  }
}

export async function resolvePostLoginPath(
  client: WebAuthClient,
  callbackUrlRaw: string | null | undefined
): Promise<string> {
  const callbackUrl = sanitizeCallbackUrl(callbackUrlRaw);
  if (callbackUrl) return callbackUrl;

  const pending = await loadPendingInvitations(client);
  if (pending.ok && pending.data.length > 0) {
    return "/accept-invitation";
  }

  return "/";
}
