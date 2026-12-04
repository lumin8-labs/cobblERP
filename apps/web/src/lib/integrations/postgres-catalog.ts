import { db, sql } from '@repo/db';

export const SYNCABLE_PG_TABLES = [
  {
    table: 'products',
    label: 'Products / Styles',
    orgColumn: 'organization_id',
  },
  {
    table: 'work_orders',
    label: 'Work Orders',
    orgColumn: 'organization_id',
  },
  {
    table: 'inventory_items',
    label: 'Inventory Items',
    orgColumn: 'organization_id',
  },
] as const;

export type SyncablePgTable = (typeof SYNCABLE_PG_TABLES)[number]['table'];

export interface SyncablePgTableInfo {
  table: SyncablePgTable;
  label: string;
  orgColumn: string;
}

export interface PgColumn {
  name: string;
  dataType: string;
  udtName: string;
  nullable: boolean;
  position: number;
}

export function listPostgresTables(): Array<{
  table: SyncablePgTable;
  label: string;
}> {
  return SYNCABLE_PG_TABLES.map(({ table, label }) => ({ table, label }));
}

export function isSyncablePgTable(value: string): value is SyncablePgTable {
  return SYNCABLE_PG_TABLES.some((entry) => entry.table === value);
}

export function getSyncablePgTable(value: string): SyncablePgTableInfo {
  const found = SYNCABLE_PG_TABLES.find((entry) => entry.table === value);
  if (!found) {
    throw new Error(`Unsupported Postgres table: ${value}`);
  }
  return found as SyncablePgTableInfo;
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

export async function listPostgresColumns(
  table: string
): Promise<PgColumn[]> {
  if (!isSyncablePgTable(table)) {
    throw new Error(`Unsupported Postgres table: ${table}`);
  }

  const result = await db.execute(sql`
    SELECT column_name, data_type, udt_name, is_nullable, ordinal_position
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${table}
    ORDER BY ordinal_position
  `);

  return extractRows(result).map((row) => ({
    name: String(row.column_name),
    dataType: String(row.data_type),
    udtName: String(row.udt_name ?? ''),
    nullable: String(row.is_nullable ?? '').toUpperCase() === 'YES',
    position: Number(row.ordinal_position ?? 0),
  }));
}

export function quotePgIdentifier(identifier: string): string {
  if (typeof identifier !== 'string') {
    throw new Error('Invalid Postgres identifier.');
  }
  const trimmed = identifier.trim();
  if (!trimmed) throw new Error('Postgres identifier is empty.');
  if (trimmed.length > 63) throw new Error('Postgres identifier is too long.');
  if (hasUnsafeCharacter(trimmed)) {
    throw new Error('Postgres identifier contains unsupported characters.');
  }
  return `"${trimmed}"`;
}

function hasUnsafeCharacter(value: string): boolean {
  return Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return char === '"' || code < 32 || code === 127;
  });
}
