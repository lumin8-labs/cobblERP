import { describe, expect, it } from 'vitest';
import {
  SECRET_KEY_PATTERN,
  SHOETECH_PASSWORD_SECRET,
  SHOETECH_SECRET_KIND,
} from '../../src/lib/secrets/constants';

describe('secret key naming', () => {
  it('accepts the Shoetech kind and name', () => {
    expect(SECRET_KEY_PATTERN.test(SHOETECH_SECRET_KIND)).toBe(true);
    expect(SECRET_KEY_PATTERN.test(SHOETECH_PASSWORD_SECRET)).toBe(true);
  });

  it('rejects spaces and empty keys', () => {
    expect(SECRET_KEY_PATTERN.test('bad key')).toBe(false);
    expect(SECRET_KEY_PATTERN.test('')).toBe(false);
  });
});
