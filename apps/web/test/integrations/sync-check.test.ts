import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getConnection: vi.fn(),
  oracleExecute: vi.fn(),
  close: vi.fn(),
  rollback: vi.fn(),
  dbExecute: vi.fn(),
}));

vi.mock('oracledb', () => ({
  default: {
    getConnection: mocks.getConnection,
    OUT_FORMAT_ARRAY: 4001,
  },
}));

vi.mock('@repo/db', () => {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => ({
    text: strings.join('?'),
    values,
  });
  (sql as unknown as { identifier: (name: string) => string }).identifier = (
    name: string
  ) => `"${name}"`;
  return { db: { execute: mocks.dbExecute }, sql };
});

import {
  checkMissingRecords,
  normalizeKeyValue,
  SyncCheckError,
} from '../../src/lib/integrations/sync-check';

const config = {
  host: 'oracle.shoetech.internal',
  port: 1521,
  serviceName: 'SHOETECH',
  username: 'readonly_user',
  password: 'secret',
};

const ORACLE_COLUMNS_META = [
  { name: 'COLUMN_NAME' },
  { name: 'DATA_TYPE' },
  { name: 'DATA_LENGTH' },
  { name: 'DATA_PRECISION' },
  { name: 'DATA_SCALE' },
  { name: 'NULLABLE' },
  { name: 'COLUMN_ID' },
];

function mockOracleKeys(oracleDataTypes: string[], values: unknown[][]) {
  mocks.oracleExecute.mockImplementation(async (statement: string) => {
    if (statement === 'SET TRANSACTION READ ONLY') return {};
    if (statement.includes('ALL_TAB_COLUMNS')) {
      return {
        metaData: ORACLE_COLUMNS_META,
        rows: values.slice(0, 1).map((_, index) => [
          'STYLE_CODE',
          oracleDataTypes[index] ?? 'VARCHAR2',
          100,
          null,
          null,
          'N',
          1,
        ]),
      };
    }
    if (statement.includes('OFFSET')) {
      return { metaData: [{ name: 'STYLE_CODE' }], rows: values };
    }
    return {};
  });
}

function connect() {
  mocks.getConnection.mockResolvedValue({
    execute: mocks.oracleExecute,
    close: mocks.close,
    rollback: mocks.rollback,
    callTimeout: 0,
  });
}

function mockPg(pgValues: unknown[], pgDataType = 'character varying') {
  mocks.dbExecute.mockImplementation(
    async (query: { text?: string } | undefined) => {
      const text = query?.text ?? '';
      if (text.includes('information_schema.columns')) {
        return {
          rows: [
            {
              column_name: 'style_code',
              data_type: pgDataType,
              udt_name: pgDataType === 'numeric' ? 'numeric' : 'varchar',
              is_nullable: 'NO',
              ordinal_position: 1,
            },
          ],
        };
      }
      return { rows: pgValues.map((value) => ({ key_value: value })) };
    }
  );
}

const baseInput = {
  organizationId: 'org-1',
  oracle: { owner: 'SHOETECH', table: 'PRODUCTS', keyColumn: 'STYLE_CODE' },
  postgres: {
    table: 'products' as const,
    keyColumn: 'style_code',
  },
};

describe('missing-record check', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.close.mockResolvedValue(undefined);
    mocks.rollback.mockResolvedValue(undefined);
    connect();
  });

  it('reports Oracle keys that are absent in Postgres', async () => {
    mockOracleKeys(['VARCHAR2'], [['OXF-1'], ['OXF-2'], ['OXF-3']]);
    mockPg(['OXF-1', 'OXF-2']);

    const result = await checkMissingRecords(config, baseInput);

    expect(result.oracle).toEqual({ count: 3, truncated: false });
    expect(result.postgres).toEqual({ count: 2, truncated: false });
    expect(result.missingCount).toBe(1);
    expect(result.missingSample).toEqual(['OXF-3']);
    expect(result.key).toEqual({
      oracleColumn: 'STYLE_CODE',
      postgresColumn: 'style_code',
    });
  });

  it('supports case-insensitive key comparison', async () => {
    mockOracleKeys(['VARCHAR2'], [['abc']]);
    mockPg(['ABC']);

    const sensitive = await checkMissingRecords(config, baseInput);
    expect(sensitive.missingCount).toBe(1);

    vi.clearAllMocks();
    mocks.close.mockResolvedValue(undefined);
    mocks.rollback.mockResolvedValue(undefined);
    connect();
    mockOracleKeys(['VARCHAR2'], [['abc']]);
    mockPg(['ABC']);

    const insensitive = await checkMissingRecords(config, {
      ...baseInput,
      options: { caseInsensitive: true },
    });
    expect(insensitive.normalized.caseInsensitive).toBe(true);
    expect(insensitive.missingCount).toBe(0);
  });

  it('normalizes numeric values when both sides are numbers', () => {
    expect(normalizeKeyValue(1, { caseInsensitive: false, numeric: true })).toBe(
      '1'
    );
    expect(
      normalizeKeyValue('1.00', { caseInsensitive: false, numeric: true })
    ).toBe('1');
    expect(
      normalizeKeyValue('001', { caseInsensitive: false, numeric: false })
    ).toBe('001');
  });

  it('rejects unsupported Postgres tables', async () => {
    await expect(
      checkMissingRecords(config, {
        ...baseInput,
        postgres: { table: 'user' as never, keyColumn: 'id' },
      })
    ).rejects.toThrow(SyncCheckError);
  });

  it('only issues SELECT statements', async () => {
    mockOracleKeys(['VARCHAR2'], [['OXF-1']]);
    mockPg(['OXF-1']);

    await checkMissingRecords(config, baseInput);

    const oracleSql = mocks.oracleExecute.mock.calls
      .map((call) => String(call[0]))
      .join('\n');
    const postgresSql = mocks.dbExecute.mock.calls
      .map((call) => String((call[0] as { text?: string })?.text ?? ''))
      .join('\n');

    expect(oracleSql).not.toMatch(/\b(insert|update|delete|merge)\b/i);
    expect(postgresSql).not.toMatch(/\b(insert|update|delete)\b/i);
    expect(oracleSql).toContain('SELECT');
  });
});
