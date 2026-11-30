import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateServerEnv } from '../../src/lib/config/env';

const validKeyMap = JSON.stringify({
  v1: randomBytes(32).toString('base64'),
});

describe('server env validation', () => {
  const original = {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    SECRETS_MASTER_KEYS: process.env.SECRETS_MASTER_KEYS,
    SECRETS_ACTIVE_KEY_VERSION: process.env.SECRETS_ACTIVE_KEY_VERSION,
    NEXT_PHASE: process.env.NEXT_PHASE,
  };

  beforeEach(() => {
    process.env.DATABASE_URL = 'postgresql://example';
    process.env.BETTER_AUTH_SECRET = 'x'.repeat(32);
    process.env.SECRETS_MASTER_KEYS = validKeyMap;
    process.env.SECRETS_ACTIVE_KEY_VERSION = 'v1';
    delete process.env.NEXT_PHASE;
    vi.stubEnv('NODE_ENV', 'test');
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('accepts a valid configuration', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = validateServerEnv();
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('reports missing platform secrets', () => {
    delete process.env.DATABASE_URL;
    delete process.env.SECRETS_MASTER_KEYS;
    process.env.BETTER_AUTH_SECRET = 'short';

    const result = validateServerEnv();
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toMatch(/DATABASE_URL/);
    expect(result.errors.join(' ')).toMatch(/SECRETS_MASTER_KEYS/);
    expect(result.errors.join(' ')).toMatch(/at least 32/);
  });

  it('skips validation during the production build phase', () => {
    delete process.env.DATABASE_URL;
    process.env.NEXT_PHASE = 'phase-production-build';

    expect(validateServerEnv().ok).toBe(true);
  });

  it('throws in production when configuration is invalid', () => {
    delete process.env.SECRETS_MASTER_KEYS;
    vi.stubEnv('NODE_ENV', 'production');

    expect(() => validateServerEnv({ throwOnError: true })).toThrow(
      /Invalid server configuration/
    );
  });
});
