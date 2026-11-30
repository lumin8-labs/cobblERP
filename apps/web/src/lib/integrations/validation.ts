export interface ShoetechConnectionInput {
  host: string;
  port: number;
  serviceName: string;
  username: string;
  password?: string;
  enabled: boolean;
}

export type ShoetechValidationResult =
  | { ok: true; value: ShoetechConnectionInput }
  | { ok: false; errors: Record<string, string> };

export const DEFAULT_ORACLE_PORT = 1521;
export const MAX_PASSWORD_LENGTH = 1024;

const HOST_PATTERN =
  /^(?=.{1,255}$)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const SERVICE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._$-]{0,127}$/;

export function isHostAllowed(host: string): boolean {
  const allowlist = (process.env.SHOETECH_ALLOWED_HOSTS || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  if (allowlist.length === 0) return true;

  const normalized = host.toLowerCase();
  return allowlist.some(
    (entry) =>
      normalized === entry || normalized.endsWith(`.${entry}`)
  );
}

export function validateShoetechInput(
  input: unknown,
  options: { passwordOptional?: boolean } = {}
): ShoetechValidationResult {
  const errors: Record<string, string> = {};
  const body = (input ?? {}) as Record<string, unknown>;

  const host = typeof body.host === 'string' ? body.host.trim() : '';
  if (!host) {
    errors.host = 'Enter the Oracle hostname or IP address.';
  } else if (!HOST_PATTERN.test(host)) {
    errors.host = 'Enter a valid hostname without a scheme, path, or port.';
  } else if (!isHostAllowed(host)) {
    errors.host = 'This host is not in the SHOETECH_ALLOWED_HOSTS allowlist.';
  }

  const rawPort =
    body.port === undefined || body.port === null || body.port === ''
      ? DEFAULT_ORACLE_PORT
      : Number(body.port);
  if (!Number.isInteger(rawPort) || rawPort < 1 || rawPort > 65535) {
    errors.port = 'Port must be a whole number between 1 and 65535.';
  }

  const serviceName =
    typeof body.serviceName === 'string' ? body.serviceName.trim() : '';
  if (!serviceName) {
    errors.serviceName = 'Enter the Oracle service name.';
  } else if (!SERVICE_PATTERN.test(serviceName)) {
    errors.serviceName =
      'Service name may only contain letters, numbers, dots, underscores, $ and hyphens.';
  }

  const username =
    typeof body.username === 'string' ? body.username.trim() : '';
  if (!username) {
    errors.username = 'Enter the Oracle username.';
  } else if (username.length > 128 || /\s/.test(username)) {
    errors.username = 'Username must be at most 128 characters and contain no spaces.';
  }

  const password =
    typeof body.password === 'string' ? body.password : undefined;
  if (password !== undefined && password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
  } else if (!options.passwordOptional && !password) {
    errors.password = 'Enter the Oracle password.';
  }

  const enabled = body.enabled === undefined ? true : Boolean(body.enabled);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      host,
      port: rawPort,
      serviceName,
      username,
      password: password || undefined,
      enabled,
    },
  };
}
