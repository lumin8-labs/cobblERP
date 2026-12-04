import {
  runReadOnlyQueryWithBinds,
  type OracleConnectionConfig,
  type QueryResult,
} from './shoetech';

export interface OracleTableRef {
  owner: string;
  table: string;
}

export interface OracleColumn {
  name: string;
  dataType: string;
  dataLength: number | null;
  dataPrecision: number | null;
  dataScale: number | null;
  nullable: boolean;
  position: number;
}

export const DEFAULT_ORACLE_TABLE_LIMIT = 500;
const MAX_ORACLE_TABLE_LIMIT = 2000;
const MAX_ORACLE_COLUMNS = 5000;

function cell(
  result: QueryResult,
  row: unknown[],
  columnName: string
): unknown {
  const index = result.columns.indexOf(columnName);
  return index >= 0 ? row[index] : undefined;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function listOracleTables(
  config: OracleConnectionConfig,
  options: { owner?: string; search?: string; limit?: number } = {}
): Promise<{ owners: string[]; tables: OracleTableRef[]; truncated: boolean }> {
  const requestedLimit = Math.trunc(options.limit ?? DEFAULT_ORACLE_TABLE_LIMIT);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(MAX_ORACLE_TABLE_LIMIT, Math.max(1, requestedLimit))
    : DEFAULT_ORACLE_TABLE_LIMIT;

  const clauses = [
    "TABLE_NAME NOT LIKE 'BIN$%'",
    "OWNER NOT IN ('SYS', 'SYSTEM', 'SYSAUX', 'OUTLN', 'DBSNMP', 'XDB')",
  ];
  const binds: Record<string, unknown> = {};

  if (options.owner && options.owner.trim()) {
    clauses.push('OWNER = :p_owner');
    binds.p_owner = options.owner.trim();
  }
  if (options.search && options.search.trim()) {
    clauses.push('UPPER(TABLE_NAME) LIKE :p_search');
    binds.p_search = `%${options.search.trim().toUpperCase()}%`;
  }

  const sql = `SELECT OWNER, TABLE_NAME FROM (
    SELECT OWNER, TABLE_NAME FROM ALL_TABLES
    WHERE ${clauses.join(' AND ')}
    ORDER BY OWNER, TABLE_NAME
  ) WHERE ROWNUM <= ${limit + 1}`;

  const result = await runReadOnlyQueryWithBinds(config, sql, {
    binds,
    maxRows: limit,
    timeoutMs: 30_000,
  });

  const tables: OracleTableRef[] = result.rows.map((row) => ({
    owner: String(cell(result, row, 'OWNER') ?? ''),
    table: String(cell(result, row, 'TABLE_NAME') ?? ''),
  }));

  const owners = Array.from(new Set(tables.map((entry) => entry.owner))).sort();

  return { owners, tables, truncated: result.truncated };
}

export async function listOracleColumns(
  config: OracleConnectionConfig,
  owner: string,
  table: string
): Promise<OracleColumn[]> {
  const result = await runReadOnlyQueryWithBinds(
    config,
    `SELECT COLUMN_NAME, DATA_TYPE, DATA_LENGTH, DATA_PRECISION, DATA_SCALE, NULLABLE, COLUMN_ID
     FROM ALL_TAB_COLUMNS
     WHERE OWNER = :p_owner AND TABLE_NAME = :p_table
     ORDER BY COLUMN_ID`,
    {
      binds: { p_owner: owner, p_table: table },
      maxRows: MAX_ORACLE_COLUMNS,
      timeoutMs: 30_000,
    }
  );

  return result.rows.map((row) => ({
    name: String(cell(result, row, 'COLUMN_NAME') ?? ''),
    dataType: String(cell(result, row, 'DATA_TYPE') ?? ''),
    dataLength: toNumberOrNull(cell(result, row, 'DATA_LENGTH')),
    dataPrecision: toNumberOrNull(cell(result, row, 'DATA_PRECISION')),
    dataScale: toNumberOrNull(cell(result, row, 'DATA_SCALE')),
    nullable: String(cell(result, row, 'NULLABLE') ?? '').toUpperCase() === 'Y',
    position: toNumberOrNull(cell(result, row, 'COLUMN_ID')) ?? 0,
  }));
}

export function quoteOracleIdentifier(identifier: string): string {
  if (typeof identifier !== 'string') {
    throw new Error('Invalid Oracle identifier.');
  }
  const trimmed = identifier.trim();
  if (!trimmed) throw new Error('Oracle identifier is empty.');
  if (trimmed.length > 128) throw new Error('Oracle identifier is too long.');
  if (trimmed.includes('.') || hasUnsafeCharacter(trimmed)) {
    throw new Error('Oracle identifier contains unsupported characters.');
  }
  return `"${trimmed}"`;
}

function hasUnsafeCharacter(value: string): boolean {
  return Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return char === '"' || code < 32 || code === 127;
  });
}
