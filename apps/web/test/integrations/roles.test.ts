import { describe, expect, it } from 'vitest';
import { canManageIntegrations } from '../../src/lib/integrations/roles';

describe('integration role access', () => {
  it('allows owners and admins only', () => {
    expect(canManageIntegrations('owner')).toBe(true);
    expect(canManageIntegrations('admin')).toBe(true);
    expect(canManageIntegrations('manager')).toBe(false);
    expect(canManageIntegrations('member')).toBe(false);
    expect(canManageIntegrations(null)).toBe(false);
    expect(canManageIntegrations(undefined)).toBe(false);
  });
});
