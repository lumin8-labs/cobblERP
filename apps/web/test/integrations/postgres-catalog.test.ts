import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
}));

vi.mock('@repo/db', () => {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => ({
    text: strings.join('?'),
    values,
  });
  (sql as unknown as { identifier: (name: string) => string }).identifier = (
    name: string
  ) => `"${name}"`;
  return { db: { execute: mocks.execute }, sql };
});

import {
  getSyncablePgTable,
  isSyncablePgTable,
  listPostgresColumns,
  listPostgresTables,
  quotePgIdentifier,
} from '../../src/lib/integrations/postgres-catalog';

describe('Postgres catalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exposes the tenant-table allowlist', () => {
    expect(listPostgresTables().map((entry) => entry.table)).toEqual([
      'products',
      'work_orders',
      'inventory_items',
    ]);
    expect(isSyncablePgTable('products')).toBe(true);
    expect(isSyncablePgTable('user')).toBe(false);
    expect(getSyncablePgTable('products').orgColumn).toBe('organization_id');
  });

  it('reads columns from information_schema', async () => {
    mocks.execute.mockResolvedValue({
      rows: [
        {
          column_name: 'style_code',
          data_type: 'character varying',
          udt_name: 'varchar',
          is_nullable: 'NO',
          ordinal_position: 1,
        },
      ],
    });

    const columns = await listPostgresColumns('products');

    expect(columns).toEqual([
      {
        name: 'style_code',
        dataType: 'character varying',
        udtName: 'varchar',
        nullable: false,
        position: 1,
      },
    ]);
    const query = mocks.execute.mock.calls[0][0] as { text: string; values: unknown[] };
    expect(query.text).toContain('information_schema.columns');
    expect(query.values).toContain('products');
  });

  it('rejects tables outside the allowlist before querying', async () => {
    await expect(listPostgresColumns('user')).rejects.toThrow(
      /Unsupported Postgres table/
    );
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it('quotes identifiers safely', () => {
    expect(quotePgIdentifier('style_code')).toBe('"style_code"');
    expect(() => quotePgIdentifier('a"b')).toThrow();
    expect(() => quotePgIdentifier('')).toThrow();
    expect(() => quotePgIdentifier('X'.repeat(64))).toThrow();
  });
});
