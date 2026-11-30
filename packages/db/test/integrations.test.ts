import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { shoetechConnections } from '../src/schema/integrations';

describe('Shoetech integration schema', () => {
  it('stores an encrypted Oracle connection per organization', () => {
    const config = getTableConfig(shoetechConnections);
    const columns = config.columns.map((column) => column.name);

    expect(columns).toEqual(
      expect.arrayContaining([
        'id',
        'organization_id',
        'host',
        'port',
        'service_name',
        'username',
        'secret_id',
        'enabled',
        'status',
        'last_tested_at',
        'last_error',
        'created_by',
      ])
    );

    const port = config.columns.find((column) => column.name === 'port');
    expect(port?.default).toBe(1521);

    expect(
      config.indexes.map((index) => index.config.name)
    ).toContain('uq_shoetech_connections_org');
  });
});
