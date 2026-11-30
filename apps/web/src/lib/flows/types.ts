import type { authClient } from "../auth-client";

export type WebAuthClient = typeof authClient;

export interface AuthErrorLike {
  message?: string | null;
}

export interface AuthResponseLike<T = unknown> {
  data?: T | null;
  error?: AuthErrorLike | null;
}

export type FlowResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

export function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return fallback;
}

export function unwrap<T>(
  response: AuthResponseLike<T> | null | undefined,
  fallback: string
): FlowResult<T> {
  if (!response) {
    return { ok: false, message: fallback };
  }
  if (response.error) {
    return { ok: false, message: response.error.message || fallback };
  }
  return { ok: true, data: (response.data ?? null) as T };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
