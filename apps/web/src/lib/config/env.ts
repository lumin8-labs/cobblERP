import { parseMasterKeys } from '@repo/secrets';

export interface EnvValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export function validateServerEnv(options?: {
  throwOnError?: boolean;
  skipBuildPhase?: boolean;
}): EnvValidationResult {
  const skipBuildPhase = options?.skipBuildPhase ?? true;
  const throwOnError =
    options?.throwOnError ?? process.env.NODE_ENV === 'production';

  if (skipBuildPhase && process.env.NEXT_PHASE === 'phase-production-build') {
    return { ok: true, errors: [], warnings: [] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  if (!process.env.DATABASE_URL) {
    errors.push('DATABASE_URL is required.');
  }

  const authSecret = process.env.BETTER_AUTH_SECRET;
  if (!authSecret) {
    errors.push('BETTER_AUTH_SECRET is required.');
  } else if (authSecret.length < 32) {
    errors.push('BETTER_AUTH_SECRET must be at least 32 characters.');
  }

  try {
    parseMasterKeys();
  } catch (error) {
    errors.push(
      error instanceof Error
        ? error.message
        : 'SECRETS_MASTER_KEYS is invalid.'
    );
  }

  if (!process.env.NEXT_PUBLIC_APP_URL) {
    warnings.push('NEXT_PUBLIC_APP_URL is not set; defaulting to localhost.');
  }
  if (!process.env.BETTER_AUTH_URL) {
    warnings.push('BETTER_AUTH_URL is not set; defaulting to localhost.');
  }
  if (!process.env.RESEND_API_KEY) {
    warnings.push(
      'RESEND_API_KEY is not set; verification and invitation emails will not be delivered.'
    );
  }
  if (process.env.INTEGRATIONS_ENCRYPTION_KEY) {
    warnings.push(
      'INTEGRATIONS_ENCRYPTION_KEY is deprecated. It is only used by the one-time Shoetech backfill script.'
    );
  }

  const result: EnvValidationResult = {
    ok: errors.length === 0,
    errors,
    warnings,
  };

  for (const warning of warnings) {
    console.warn(`[config] ${warning}`);
  }

  if (!result.ok && throwOnError) {
    throw new Error(
      `Invalid server configuration:\n- ${errors.join('\n- ')}`
    );
  }

  return result;
}
