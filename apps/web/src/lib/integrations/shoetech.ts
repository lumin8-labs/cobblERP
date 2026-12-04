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

export interface ReadQueryOptions {
  maxRows?: number;
  binds?: Record<string, unknown> | unknown[];
  timeoutMs?: number;
}

// Internal catalog/sync reads may need more rows than the interactive console.
export const MAX_BINDED_QUERY_ROWS = 50_000;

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

function clampRows(value: number | undefined, max: number): number {
  if (value === undefined) return max;
  const parsed = Math.trunc(value);
  if (!Number.isFinite(parsed) || parsed < 1) return max;
  return Math.min(max, parsed);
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

/**
 * Opens a single read-only Oracle connection, runs `fn` inside a READ ONLY
 * transaction, and always rolls back and closes the connection afterwards.
 */
export async function withReadOnlyOracleConnection<T>(
  config: OracleConnectionConfig,
  fn: (connection: oracledb.Connection) => Promise<T>,
  timeoutMs: number = QUERY_TIMEOUT_MS
): Promise<T> {
  let connection: oracledb.Connection | undefined;

  try {
    connection = await oracledb.getConnection(toOracleConfig(config));
    connection.callTimeout = timeoutMs;
    await connection.execute('SET TRANSACTION READ ONLY');
    return await fn(connection);
  } finally {
    if (connection) {
      await connection.rollback().catch(() => undefined);
      await connection.close().catch(() => undefined);
    }
  }
}

/**
 * Runs a guarded SELECT on an existing read-only connection. The statement is
 * validated with the same guard used by the interactive SQL console.
 */
export async function executeReadOnly(
  connection: oracledb.Connection,
  sql: string,
  options: ReadQueryOptions = {}
): Promise<QueryResult> {
  const statement = assertReadOnlySql(sql);
  const limit = clampRows(options.maxRows, MAX_BINDED_QUERY_ROWS);
  const binds = (options.binds ?? {}) as oracledb.BindParameters;

  const result = await connection.execute(statement, binds, {
    maxRows: limit + 1,
    outFormat: oracledb.OUT_FORMAT_ARRAY,
  });

  const columns = (result.metaData ?? []).map((column) => column.name);
  const rawRows = result.rows ?? [];
  const truncated = rawRows.length > limit;
  const rows = rawRows
    .slice(0, limit)
    .map((row) => Array.from(row as unknown[]).map(serializeValue));

  return {
    columns,
    rows,
    rowCount: rows.length,
    truncated,
  };
}

export async function runReadOnlyQueryWithBinds(
  config: OracleConnectionConfig,
  sql: string,
  options: ReadQueryOptions = {}
): Promise<QueryResult> {
  // Validate before opening a connection so rejected statements never reach Oracle.
  const statement = assertReadOnlySql(sql);
  return withReadOnlyOracleConnection(
    config,
    (connection) => executeReadOnly(connection, statement, options),
    options.timeoutMs ?? QUERY_TIMEOUT_MS
  );
}

export async function runReadOnlyQuery(
  config: OracleConnectionConfig,
  sql: string,
  maxRows: number = MAX_QUERY_ROWS
): Promise<QueryResult> {
  const limit = clampRows(maxRows, MAX_QUERY_ROWS);
  return runReadOnlyQueryWithBinds(config, sql, { maxRows: limit });
}
