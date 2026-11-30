import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  generateMasterKey,
  KEY_ID_PATTERN,
  parseMasterKeys,
} from '../src/keys';

function key(): string {
  return randomBytes(32).toString('base64');
}

describe('master key parsing', () => {
  it('accepts a single key and uses it as active', () => {
    const set = parseMasterKeys(JSON.stringify({ v1: key() }));
    expect(set.activeKeyId).toBe('v1');
    expect(set.keys.get('v1')).toHaveLength(32);
  });

  it('uses an explicit active key and picks the highest numeric version by default', () => {
    const raw = JSON.stringify({ v2: key(), v10: key() });

    expect(parseMasterKeys(raw).activeKeyId).toBe('v10');
    expect(parseMasterKeys(raw, 'v2').activeKeyId).toBe('v2');
  });

  it('rejects malformed JSON, bad key IDs, wrong lengths, and unknown active keys', () => {
    expect(() => parseMasterKeys('not-json')).toThrow(/valid JSON/);
    expect(() =>
      parseMasterKeys(JSON.stringify({ 'bad id': key() }))
    ).toThrow(/Invalid secret key ID/);
    expect(() =>
      parseMasterKeys(JSON.stringify({ v1: randomBytes(16).toString('base64') }))
    ).toThrow(/exactly 32 bytes/);
    expect(() =>
      parseMasterKeys(JSON.stringify({ v1: key() }), 'v2')
    ).toThrow(/SECRETS_ACTIVE_KEY_VERSION/);
    expect(() => parseMasterKeys(undefined)).toThrow(/SECRETS_MASTER_KEYS/);
  });

  it('generates a valid key entry', () => {
    const generated = generateMasterKey('v3');
    expect(generated.keyId).toBe('v3');
    expect(KEY_ID_PATTERN.test(generated.keyId)).toBe(true);
    expect(Buffer.from(generated.key, 'base64')).toHaveLength(32);
  });
});
