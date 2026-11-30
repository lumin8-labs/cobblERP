import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptSecretValue,
  encryptSecretValue,
  getPayloadKeyId,
  rewrapSecretValue,
} from '../src/envelope';
import type { MasterKeySet, SecretContext } from '../src/types';

function keySet(activeKeyId = 'v1'): MasterKeySet {
  return {
    activeKeyId,
    keys: new Map([
      ['v1', randomBytes(32)],
      ['v2', randomBytes(32)],
    ]),
  };
}

const context: SecretContext = {
  organizationId: 'org-a',
  kind: 'shoetech-oracle',
  name: 'password',
};

describe('envelope encryption', () => {
  it('round-trips a tenant secret', () => {
    const keys = keySet();
    const payload = encryptSecretValue('super-secret', context, keys);

    expect(payload).not.toContain('super-secret');
    expect(getPayloadKeyId(payload)).toBe('v1');
    expect(decryptSecretValue(payload, context, keys)).toBe('super-secret');
  });

  it('binds ciphertext to the tenant and field (AAD)', () => {
    const keys = keySet();
    const payload = encryptSecretValue('super-secret', context, keys);

    expect(() =>
      decryptSecretValue(
        payload,
        { ...context, organizationId: 'org-b' },
        keys
      )
    ).toThrow();
    expect(() =>
      decryptSecretValue(payload, { ...context, kind: 'other' }, keys)
    ).toThrow();
    expect(() =>
      decryptSecretValue(payload, { ...context, name: 'other' }, keys)
    ).toThrow();
  });

  it('rejects tampered ciphertext and wrong master keys', () => {
    const keys = keySet();
    const payload = encryptSecretValue('super-secret', context, keys);
    const parts = payload.split(':');
    parts[7] = Buffer.from('tampered').toString('base64');

    expect(() => decryptSecretValue(parts.join(':'), context, keys)).toThrow();
    expect(() =>
      decryptSecretValue(payload, context, keySet())
    ).toThrow();
  });

  it('re-wraps the data key without changing the ciphertext', () => {
    const keys = keySet();
    const payload = encryptSecretValue('super-secret', context, keys);
    const before = payload.split(':');

    const rotated = rewrapSecretValue(payload, context, 'v2', keys);
    const after = rotated.split(':');

    expect(getPayloadKeyId(rotated)).toBe('v2');
    expect(after.slice(5)).toEqual(before.slice(5));
    expect(decryptSecretValue(rotated, context, keys)).toBe('super-secret');
  });

  it('refuses to re-wrap a payload under the wrong tenant context', () => {
    const keys = keySet();
    const payload = encryptSecretValue('super-secret', context, keys);

    expect(() =>
      rewrapSecretValue(
        payload,
        { ...context, organizationId: 'org-b' },
        'v2',
        keys
      )
    ).toThrow();
  });

  it('rejects empty values and malformed payloads', () => {
    const keys = keySet();
    expect(() => encryptSecretValue('', context, keys)).toThrow();
    expect(() => decryptSecretValue('not-a-payload', context, keys)).toThrow();
  });
});
