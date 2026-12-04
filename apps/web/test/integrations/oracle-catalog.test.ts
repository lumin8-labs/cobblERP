import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getConnection: vi.fn(),
  execute: vi.fn(),
  close: vi.fn(),
  rollback: vi.fn(),
}));

vi.mock('oracledb', () => ({
  default: {
    getConnection: mocks.getConnection,
    OUT_FORMAT_ARRAY: 4001,
  },
}));

import {
  listOracleColumns,
  listOracleTables,
  quoteOracleIdentifier,
} from '../../src/lib/integrations/oracle-catalog';

const config = {
  host: 'oracle.shoetech.internal',
  port: 1521,
  serviceName: 'SHOETECH',
  username: 'readonly_user',
  password: 'secret',
};

function connect() {
  mocks.getConnection.mockResolvedValue({
    execute: mocks.execute,
    close: mocks.close,
    rollback: mocks.rollback,
    callTimeout: 0,
  });
}

describe('Oracle catalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.close.mockResolvedValue(undefined);
    mocks.rollback.mockResolvedValue(undefined);
    connect();
  });

  it('lists tables and derives the owner list', async () => {
    mocks.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        metaData: [{ name: 'OWNER' }, { name: 'TABLE_NAME' }],
        rows: [
          ['SHOETECH', 'PRODUCTS'],
          ['SHOETECH', 'BUYERS'],
        ],
      });

    const result = await listOracleTables(config, {});

    expect(result.owners).toEqual(['SHOETECH']);
    expect(result.tables).toEqual([
      { owner: 'SHOETECH', table: 'PRODUCTS' },
      { owner: 'SHOETECH', table: 'BUYERS' },
    ]);
    expect(result.truncated).toBe(false);

    const query = mocks.execute.mock.calls[1][0] as string;
    expect(query).toContain('ALL_TABLES');
    expect(mocks.execute.mock.calls[1][1]).toEqual({});
  });

  it('flags truncation and applies owner/search binds', async () => {
    mocks.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        metaData: [{ name: 'OWNER' }, { name: 'TABLE_NAME' }],
        rows: [
          ['SHOETECH', 'PRODUCTS'],
          ['SHOETECH', 'PRODUCT_IMAGES'],
        ],
      });

    const result = await listOracleTables(config, {
      owner: 'SHOETECH',
      search: 'PROD',
      limit: 1,
    });

    expect(result.tables).toHaveLength(1);
    expect(result.truncated).toBe(true);
    expect(mocks.execute.mock.calls[1][1]).toEqual({
      p_owner: 'SHOETECH',
      p_search: '%PROD%',
    });
  });

  it('lists columns with parsed types and nullability', async () => {
    mocks.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        metaData: [
          { name: 'COLUMN_NAME' },
          { name: 'DATA_TYPE' },
          { name: 'DATA_LENGTH' },
          { name: 'DATA_PRECISION' },
          { name: 'DATA_SCALE' },
          { name: 'NULLABLE' },
          { name: 'COLUMN_ID' },
        ],
        rows: [
          ['STYLE_CODE', 'VARCHAR2', 100, null, null, 'N', 1],
          ['STANDARD_COST', 'NUMBER', 22, 10, 2, 'Y', 2],
        ],
      });

    const columns = await listOracleColumns(config, 'SHOETECH', 'PRODUCTS');

    expect(columns).toEqual([
      {
        name: 'STYLE_CODE',
        dataType: 'VARCHAR2',
        dataLength: 100,
        dataPrecision: null,
        dataScale: null,
        nullable: false,
        position: 1,
      },
      {
        name: 'STANDARD_COST',
        dataType: 'NUMBER',
        dataLength: 22,
        dataPrecision: 10,
        dataScale: 2,
        nullable: true,
        position: 2,
      },
    ]);
    expect(mocks.execute.mock.calls[1][1]).toEqual({
      p_owner: 'SHOETECH',
      p_table: 'PRODUCTS',
    });
  });

  it('quotes identifiers safely and rejects unsafe input', () => {
    expect(quoteOracleIdentifier('STYLE_CODE')).toBe('"STYLE_CODE"');
    expect(() => quoteOracleIdentifier('A"B')).toThrow();
    expect(() => quoteOracleIdentifier('')).toThrow();
    expect(() => quoteOracleIdentifier('A.B')).toThrow();
    expect(() => quoteOracleIdentifier('A\u0000B')).toThrow();
    expect(() => quoteOracleIdentifier('X'.repeat(129))).toThrow();
  });
});
