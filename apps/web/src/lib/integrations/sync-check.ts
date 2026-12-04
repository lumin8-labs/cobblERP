import { db, sql } from '@repo/db';
import {
  executeReadOnly,
  withReadOnlyOracleConnection,
  type OracleConnectionConfig,
} from './shoetech';
import { listOracleColumns, quoteOracleIdentifier } from './oracle-catalog';
import {
  getSyncablePgTable,
  isSyncablePgTable,
  listPostgresColumns,
  type SyncablePgTable,
} from './postgres-catalog';
import { oracleTypeFamily, postgresTypeFamily } from './type-compat';

export const MAX_SYNC_ROWS = 50_000;
export const SYNC_PAGE_SIZE = 1_000;
export const SYNC_SAMPLE_SIZE = 100;

export class SyncCheckError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'SyncCheckError';
    this.status = status;
  }
}

export interface SyncCheckInput {
  organizationId: string;
  oracle: { owner: string; table: string; keyColumn: string };
  postgres: { table: SyncablePgTable; keyColumn: string };
  options?: {
    caseInsensitive?: boolean;
    maxRows?: number;
    sampleSize?: number;
  };
}

export interface SyncCheckResult {
  oracle: { count: number; truncated: boolean };
  postgres: { count: number; truncated: boolean };
  missingCount: number;
  missingSample: string[];
  extraCount: number;
  extraSample: string[];
  key: { oracleColumn: string; postgresColumn: string };
  normalized: { caseInsensitive: boolean; numeric: boolean };
  durationMs: number;
}

const NUMERIC_PATTERN = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;

function normalizeNumericString(text: string): string {
  const trimmed = text.trim();
  if (!NUMERIC_PATTERN.test(trimmed)) return trimmed;
  const parsed = Number(trimmed);
  if (Number.isFinite(parsed) && Math.abs(parsed) <= Number.MAX_SAFE_INTEGER) {
    return String(parsed);
  }
  return trimmed.replace(/^\+/, '');
}

export function normalizeKeyValue(
  value: unknown,
  options: { caseInsensitive: boolean; numeric: boolean }
): string | null {
  if (value === null || value === undefined) return null;

  let text: string;
  if (value instanceof Date) {
    text = value.toISOString();
  } else if (Buffer.isBuffer(value)) {
    text = value.toString('base64');
  } else if (typeof value === 'bigint') {
    text = String(value);
    if (options.numeric) text = normalizeNumericString(text);
  } else if (typeof value === 'number') {
    text = String(value);
    if (options.numeric) text = normalizeNumericString(text);
  } else if (typeof value === 'object') {
    text = JSON.stringify(value);
  } else {
    text = String(value).trim();
    if (options.numeric) text = normalizeNumericString(text);
  }

  if (options.caseInsensitive) text = text.toUpperCase();
  return text;
}

function clamp(value: number | undefined, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return max;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function extractRows(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  if (
    result &&
    typeof result === 'object' &&
    Array.isArray((result as { rows?: unknown }).rows)
  ) {
    return (result as { rows: Record<string, unknown>[] }).rows;
  }
  return [];
}

async function fetchPostgresKeys(
  table: string,
  orgColumn: string,
  keyColumn: string,
  organizationId: string,
  maxRows: number
): Promise<{ rows: Record<string, unknown>[]; truncated: boolean }> {
  const result = await db.execute(sql`
    SELECT ${sql.identifier(keyColumn)} AS key_value
    FROM ${sql.identifier('public')}.${sql.identifier(table)}
    WHERE ${sql.identifier(orgColumn)} = ${organizationId}
    LIMIT ${maxRows + 1}
  `);

  const rows = extractRows(result);
  const truncated = rows.length > maxRows;
  return { rows: rows.slice(0, maxRows), truncated };
}

async function fetchOracleKeys(
  config: OracleConnectionConfig,
  owner: string,
  table: string,
  keyColumn: string,
  maxRows: number,
  onKey: (value: unknown) => void
): Promise<{ count: number; truncated: boolean }> {
  const ownerId = quoteOracleIdentifier(owner);
  const tableId = quoteOracleIdentifier(table);
  const columnId = quoteOracleIdentifier(keyColumn);

  let count = 0;
  let truncated = false;

  await withReadOnlyOracleConnection(
    config,
    async (connection) => {
      let offset = 0;
      while (offset < maxRows) {
        const pageSize = Math.min(SYNC_PAGE_SIZE, maxRows - offset);
        const statement = `SELECT ${columnId} FROM ${ownerId}.${tableId}
          WHERE ${columnId} IS NOT NULL
          ORDER BY ${columnId}
          OFFSET ${offset} ROWS FETCH NEXT ${pageSize} ROWS ONLY`;

        const page = await executeReadOnly(connection, statement, {
          maxRows: pageSize,
          timeoutMs: 30_000,
        });

        for (const row of page.rows) {
          onKey(row[0]);
          count += 1;
        }

        if (page.rows.length < pageSize) break;
        offset += pageSize;
        if (offset >= maxRows) {
          truncated = true;
          break;
        }
      }
    },
    30_000
  );

  return { count, truncated };
}

export async function checkMissingRecords(
  config: OracleConnectionConfig,
  input: SyncCheckInput
): Promise<SyncCheckResult> {
  const startedAt = Date.now();

  if (!isSyncablePgTable(input.postgres.table)) {
    throw new SyncCheckError(
      `Unsupported Postgres table: ${input.postgres.table}`,
      400
    );
  }
  const tableInfo = getSyncablePgTable(input.postgres.table);

  const pgColumns = await listPostgresColumns(tableInfo.table);
  const pgKey = pgColumns.find((c) => c.name === input.postgres.keyColumn);
  if (!pgKey) {
    throw new SyncCheckError(
      `Unknown Postgres column: ${input.postgres.keyColumn}`,
      400
    );
  }

  const oracleColumns = await listOracleColumns(
    config,
    input.oracle.owner,
    input.oracle.table
  );
  const oracleKey =
    oracleColumns.find((c) => c.name === input.oracle.keyColumn) ??
    oracleColumns.find(
      (c) => c.name.toUpperCase() === input.oracle.keyColumn.toUpperCase()
    );
  if (!oracleKey) {
    throw new SyncCheckError(
      `Unknown Oracle column: ${input.oracle.keyColumn}`,
      400
    );
  }

  const maxRows = clamp(input.options?.maxRows, 1, MAX_SYNC_ROWS);
  const sampleSize = clamp(input.options?.sampleSize, 1, 1_000);
  const caseInsensitive = Boolean(input.options?.caseInsensitive);
  const numeric =
    oracleTypeFamily(oracleKey.dataType) === 'number' &&
    postgresTypeFamily(pgKey.dataType, pgKey.udtName) === 'number';

  const pgResult = await fetchPostgresKeys(
    tableInfo.table,
    tableInfo.orgColumn,
    pgKey.name,
    input.organizationId,
    maxRows
  );

  const pgSet = new Set<string>();
  for (const row of pgResult.rows) {
    const normalized = normalizeKeyValue(row.key_value, {
      caseInsensitive,
      numeric,
    });
    if (normalized !== null) pgSet.add(normalized);
  }

  const oracleSet = new Set<string>();
  const oracleResult = await fetchOracleKeys(
    config,
    input.oracle.owner,
    input.oracle.table,
    oracleKey.name,
    maxRows,
    (raw) => {
      const normalized = normalizeKeyValue(raw, {
        caseInsensitive,
        numeric,
      });
      if (normalized !== null) oracleSet.add(normalized);
    }
  );

  const missing: string[] = [];
  for (const key of oracleSet) {
    if (!pgSet.has(key)) missing.push(key);
  }

  const extra: string[] = [];
  for (const key of pgSet) {
    if (!oracleSet.has(key)) extra.push(key);
  }

  return {
    oracle: { count: oracleSet.size, truncated: oracleResult.truncated },
    postgres: { count: pgSet.size, truncated: pgResult.truncated },
    missingCount: missing.length,
    missingSample: missing.slice(0, sampleSize),
    extraCount: extra.length,
    extraSample: extra.slice(0, sampleSize),
    key: {
      oracleColumn: oracleKey.name,
      postgresColumn: pgKey.name,
    },
    normalized: { caseInsensitive, numeric },
    durationMs: Date.now() - startedAt,
  };
}
