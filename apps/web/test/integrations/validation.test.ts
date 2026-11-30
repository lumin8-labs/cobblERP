import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_ORACLE_PORT,
  validateShoetechInput,
} from '../../src/lib/integrations/validation';

const validInput = {
  host: 'oracle.shoetech.internal',
  port: '1521',
  serviceName: 'SHOETECH',
  username: 'readonly_user',
  password: 'secret',
  enabled: true,
};

describe('Shoetech input validation', () => {
  const originalAllowlist = process.env.SHOETECH_ALLOWED_HOSTS;

  afterEach(() => {
    if (originalAllowlist === undefined) {
      delete process.env.SHOETECH_ALLOWED_HOSTS;
    } else {
      process.env.SHOETECH_ALLOWED_HOSTS = originalAllowlist;
    }
  });

  it('normalizes a valid connection', () => {
    const result = validateShoetechInput(validInput);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({
        host: 'oracle.shoetech.internal',
        port: 1521,
        serviceName: 'SHOETECH',
        username: 'readonly_user',
        enabled: true,
      });
    }
  });

  it('defaults the Oracle port and enabled flag', () => {
    const result = validateShoetechInput({
      host: 'db.example.com',
      serviceName: 'ORCL',
      username: 'reader',
      password: 'secret',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.port).toBe(DEFAULT_ORACLE_PORT);
      expect(result.value.enabled).toBe(true);
    }
  });

  it('rejects invalid hosts, ports, and service names', () => {
    const result = validateShoetechInput({
      host: 'https://db.example.com/path',
      port: 70000,
      serviceName: 'bad service!',
      username: 'has space',
      password: '',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.host).toBeDefined();
      expect(result.errors.port).toBeDefined();
      expect(result.errors.serviceName).toBeDefined();
      expect(result.errors.username).toBeDefined();
      expect(result.errors.password).toBeDefined();
    }
  });

  it('allows a blank password when explicitly optional', () => {
    const result = validateShoetechInput(
      { ...validInput, password: '' },
      { passwordOptional: true }
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.password).toBeUndefined();
  });

  it('enforces the host allowlist when configured', () => {
    process.env.SHOETECH_ALLOWED_HOSTS = 'shoetech.internal,example.com';

    expect(validateShoetechInput(validInput).ok).toBe(true);
    expect(
      validateShoetechInput({ ...validInput, host: 'db.example.com' }).ok
    ).toBe(true);
    expect(
      validateShoetechInput({ ...validInput, host: 'evil.example.net' }).ok
    ).toBe(false);
  });
});
