import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { shoetechConnections } from '../src/schema/integrations';
import {
  organizationSecretEvents,
  organizationSecrets,
} from '../src/schema/secrets';

describe('tenant secrets schema', () => {
  it('scopes secrets to an organization with a unique kind/name', () => {
    const config = getTableConfig(organizationSecrets);
    const columns = config.columns.map((column) => column.name);

    expect(columns).toEqual(
      expect.arrayContaining([
        'id',
        'organization_id',
        'kind',
        'name',
        'ciphertext',
        'key_id',
        'version',
        'created_by',
        'updated_by',
        'last_used_at',
      ])
    );

    expect(
      config.indexes.map((index) => index.config.name)
    ).toContain('uq_organization_secrets_org_kind_name');
  });

  it('records audit events without secret material', () => {
    const columns = getTableConfig(organizationSecretEvents).columns.map(
      (column) => column.name
    );

    expect(columns).toEqual(
      expect.arrayContaining([
        'organization_id',
        'secret_id',
        'action',
        'actor_id',
        'actor_role',
        'ip_address',
        'user_agent',
        'metadata',
      ])
    );
    expect(columns).not.toContain('ciphertext');
    expect(columns).not.toContain('value');
  });

  it('links Shoetech connections to a secret and has no legacy password column', () => {
    const config = getTableConfig(shoetechConnections);
    const columns = config.columns.map((column) => column.name);

    expect(columns).toContain('secret_id');
    expect(columns).not.toContain('password_ciphertext');
  });
});
