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
  buildConnectString,
  runReadOnlyQuery,
  testShoetechConnection,
} from '../../src/lib/integrations/shoetech';

const config = {
  host: 'oracle.shoetech.internal',
  port: 1521,
  serviceName: 'SHOETECH',
  username: 'readonly_user',
  password: 'secret',
};

describe('Shoetech Oracle connector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.close.mockResolvedValue(undefined);
    mocks.rollback.mockResolvedValue(undefined);
    mocks.getConnection.mockResolvedValue({
      execute: mocks.execute,
      close: mocks.close,
      rollback: mocks.rollback,
      callTimeout: 0,
      oracleServerVersionString: 'Oracle Database 19c',
    });
  });

  it('builds an Oracle service-name connect string', () => {
    expect(buildConnectString(config)).toBe(
      'oracle.shoetech.internal:1521/SHOETECH'
    );
  });

  it('tests a connection and returns the server version', async () => {
    mocks.execute.mockResolvedValue({ rows: [[1]] });

    const result = await testShoetechConnection(config);

    expect(result).toEqual({ ok: true, version: 'Oracle Database 19c' });
    expect(mocks.getConnection).toHaveBeenCalledWith({
      user: 'readonly_user',
      password: 'secret',
      connectString: 'oracle.shoetech.internal:1521/SHOETECH',
      connectTimeout: 10,
    });
    expect(mocks.close).toHaveBeenCalled();
  });

  it('returns the Oracle error instead of throwing', async () => {
    mocks.getConnection.mockRejectedValue(new Error('ORA-12541: no listener'));

    const result = await testShoetechConnection(config);

    expect(result).toEqual({ ok: false, error: 'ORA-12541: no listener' });
  });

  it('runs a query in a READ ONLY transaction and caps rows', async () => {
    mocks.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        metaData: [{ name: 'ID' }, { name: 'NAME' }],
        rows: [[1, 'one'], [2, 'two']],
      });

    const result = await runReadOnlyQuery(
      config,
      'SELECT id, name FROM sample',
      10
    );

    expect(mocks.execute).toHaveBeenNthCalledWith(
      1,
      'SET TRANSACTION READ ONLY'
    );
    expect(mocks.execute).toHaveBeenNthCalledWith(
      2,
      'SELECT id, name FROM sample',
      {},
      { maxRows: 11, outFormat: 4001 }
    );
    expect(mocks.rollback).toHaveBeenCalled();
    expect(mocks.close).toHaveBeenCalled();
    expect(result).toEqual({
      columns: ['ID', 'NAME'],
      rows: [
        [1, 'one'],
        [2, 'two'],
      ],
      rowCount: 2,
      truncated: false,
    });
  });

  it('flags truncation when more rows exist', async () => {
    mocks.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        metaData: [{ name: 'ID' }],
        rows: [[1], [2], [3]],
      });

    const result = await runReadOnlyQuery(config, 'SELECT id FROM sample', 2);

    expect(result.rowCount).toBe(2);
    expect(result.truncated).toBe(true);
  });

  it('serializes dates and buffers', async () => {
    const date = new Date('2026-01-01T00:00:00.000Z');
    mocks.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        metaData: [{ name: 'CREATED' }, { name: 'BLOB' }, { name: 'EMPTY' }],
        rows: [[date, Buffer.from('abc'), null]],
      });

    const result = await runReadOnlyQuery(config, 'SELECT * FROM sample', 10);

    expect(result.rows[0]).toEqual([
      '2026-01-01T00:00:00.000Z',
      Buffer.from('abc').toString('base64'),
      null,
    ]);
  });

  it('rejects write statements before connecting', async () => {
    await expect(
      runReadOnlyQuery(config, 'DELETE FROM sample', 10)
    ).rejects.toThrow(/Only SELECT queries/);
    expect(mocks.getConnection).not.toHaveBeenCalled();
  });
});
