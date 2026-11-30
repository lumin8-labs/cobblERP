import { randomBytes } from 'node:crypto';
import type { GeneratedMasterKey, MasterKeySet } from './types';

export const KEY_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
export const KEY_BYTES = 32;

function numericKeyOrder(keyId: string): number {
  const match = keyId.match(/^v?(\d+)$/);
  return match ? Number(match[1]) : Number.NEGATIVE_INFINITY;
}

export function parseMasterKeys(
  rawKeys: string | undefined = process.env.SECRETS_MASTER_KEYS,
  activeKeyId: string | undefined = process.env.SECRETS_ACTIVE_KEY_VERSION
): MasterKeySet {
  if (!rawKeys || !rawKeys.trim()) {
    throw new Error(
      'SECRETS_MASTER_KEYS is not configured. Provide a JSON map of key IDs to base64-encoded 32-byte keys.'
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawKeys);
  } catch {
    throw new Error('SECRETS_MASTER_KEYS must be valid JSON.');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error('SECRETS_MASTER_KEYS must be a JSON object.');
  }

  const keys = new Map<string, Buffer>();

  for (const [keyId, value] of Object.entries(parsed)) {
    if (!KEY_ID_PATTERN.test(keyId)) {
      throw new Error(
        `Invalid secret key ID "${keyId}". Use 1–32 letters, digits, "_" or "-".`
      );
    }
    if (typeof value !== 'string') {
      throw new Error(`Secret key "${keyId}" must be a base64 string.`);
    }

    const key = Buffer.from(value, 'base64');
    if (key.length !== KEY_BYTES) {
      throw new Error(
        `Secret key "${keyId}" must decode to exactly ${KEY_BYTES} bytes.`
      );
    }
    keys.set(keyId, key);
  }

  if (keys.size === 0) {
    throw new Error('SECRETS_MASTER_KEYS must contain at least one key.');
  }

  let resolvedActive = activeKeyId?.trim();

  if (!resolvedActive) {
    if (keys.size === 1) {
      resolvedActive = keys.keys().next().value as string;
    } else {
      resolvedActive = Array.from(keys.keys()).sort(
        (a, b) => numericKeyOrder(b) - numericKeyOrder(a)
      )[0];
    }
  }

  if (!keys.has(resolvedActive)) {
    throw new Error(
      `SECRETS_ACTIVE_KEY_VERSION "${resolvedActive}" is not present in SECRETS_MASTER_KEYS.`
    );
  }

  return { activeKeyId: resolvedActive, keys };
}

export function generateMasterKey(keyId = 'v1'): GeneratedMasterKey {
  if (!KEY_ID_PATTERN.test(keyId)) {
    throw new Error(
      'Key ID must be 1–32 letters, digits, "_" or "-".'
    );
  }
  return { keyId, key: randomBytes(KEY_BYTES).toString('base64') };
}
