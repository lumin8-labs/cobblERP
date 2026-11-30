import oracledb from 'oracledb';
import {
  assertReadOnlySql,
  MAX_QUERY_ROWS,
  QUERY_TIMEOUT_MS,
} from './sql-guard';

export interface OracleConnectionConfig {
  host: string;
  port: number;
  serviceName: string;
  username: string;
  password: string;
}

export interface QueryResult {
  columns: string[];
  rows: unknown[][];
  rowCount: number;
  truncated: boolean;
}

export interface ConnectionTestResult {
  ok: boolean;
  version?: string;
  error?: string;
}

export function buildConnectString(
  config: Pick<OracleConnectionConfig, 'host' | 'port' | 'serviceName'>
): string {
  return `${config.host}:${config.port}/${config.serviceName}`;
}

function toOracleConfig(config: OracleConnectionConfig) {
  return {
    user: config.username,
    password: config.password,
    connectString: buildConnectString(config),
    connectTimeout: 10,
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to reach the Oracle database.';
}

function serializeValue(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value.toString('base64');
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'object') return String(value);
  return value;
}

export async function testShoetechConnection(
  config: OracleConnectionConfig
): Promise<ConnectionTestResult> {
  let connection: oracledb.Connection | undefined;

  try {
    connection = await oracledb.getConnection(toOracleConfig(config));
    connection.callTimeout = 10_000;
    await connection.execute('SELECT 1 FROM dual');
    return {
      ok: true,
      version: connection.oracleServerVersionString || 'Oracle',
    };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  } finally {
    if (connection) {
      await connection.close().catch(() => undefined);
    }
  }
}

export async function runReadOnlyQuery(
  config: OracleConnectionConfig,
  sql: string,
  maxRows: number = MAX_QUERY_ROWS
): Promise<QueryResult> {
  const statement = assertReadOnlySql(sql);
  const limit = Math.min(
    MAX_QUERY_ROWS,
    Math.max(1, Math.trunc(maxRows) || MAX_QUERY_ROWS)
  );

  let connection: oracledb.Connection | undefined;

  try {
    connection = await oracledb.getConnection(toOracleConfig(config));
    connection.callTimeout = QUERY_TIMEOUT_MS;

    await connection.execute('SET TRANSACTION READ ONLY');

    const result = await connection.execute(statement, {}, {
      maxRows: limit + 1,
      outFormat: oracledb.OUT_FORMAT_ARRAY,
    });

    const columns = (result.metaData ?? []).map((column) => column.name);
    const rawRows = result.rows ?? [];
    const truncated = rawRows.length > limit;
    const rows = rawRows.slice(0, limit).map((row) =>
      Array.from(row as unknown[]).map(serializeValue)
    );

    return {
      columns,
      rows,
      rowCount: rows.length,
      truncated,
    };
  } finally {
    if (connection) {
      await connection.rollback().catch(() => undefined);
      await connection.close().catch(() => undefined);
    }
  }
}
