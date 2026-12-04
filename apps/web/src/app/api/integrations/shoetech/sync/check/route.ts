import { NextResponse } from 'next/server';
import { requireSecretAccess } from '@/lib/secrets/access';
import {
  isSyncablePgTable,
  type SyncablePgTable,
} from '@/lib/integrations/postgres-catalog';
import {
  checkMissingRecords,
  SyncCheckError,
} from '@/lib/integrations/sync-check';
import {
  loadShoetechConfig,
  ShoetechUnavailableError,
} from '@/lib/integrations/shoetech-connection';

export const runtime = 'nodejs';
export const maxDuration = 300;

interface CheckBody {
  oracle?: { owner?: unknown; table?: unknown; keyColumn?: unknown };
  postgres?: { table?: unknown; keyColumn?: unknown };
  options?: {
    caseInsensitive?: unknown;
    maxRows?: unknown;
    sampleSize?: unknown;
  };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: Request) {
  const authorization = await requireSecretAccess();
  if (!authorization.ok) {
    return NextResponse.json(
      { success: false, error: authorization.error },
      { status: authorization.status }
    );
  }

  const body = (await request.json().catch(() => null)) as CheckBody | null;
  if (!body) {
    return NextResponse.json(
      { success: false, error: 'Send a JSON body describing both tables.' },
      { status: 400 }
    );
  }

  const oracleOwner = text(body.oracle?.owner);
  const oracleTable = text(body.oracle?.table);
  const oracleKey = text(body.oracle?.keyColumn);
  const pgTable = text(body.postgres?.table);
  const pgKey = text(body.postgres?.keyColumn);

  if (!oracleOwner || !oracleTable || !oracleKey) {
    return NextResponse.json(
      {
        success: false,
        error: 'Select the Oracle owner, table, and match-key column.',
      },
      { status: 400 }
    );
  }
  if (!isSyncablePgTable(pgTable) || !pgKey) {
    return NextResponse.json(
      {
        success: false,
        error: 'Select a supported Postgres table and match-key column.',
      },
      { status: 400 }
    );
  }

  const options: {
    caseInsensitive?: boolean;
    maxRows?: number;
    sampleSize?: number;
  } = {};
  if (typeof body.options?.caseInsensitive === 'boolean') {
    options.caseInsensitive = body.options.caseInsensitive;
  }
  if (Number.isFinite(Number(body.options?.maxRows))) {
    options.maxRows = Number(body.options?.maxRows);
  }
  if (Number.isFinite(Number(body.options?.sampleSize))) {
    options.sampleSize = Number(body.options?.sampleSize);
  }

  try {
    const config = await loadShoetechConfig(
      authorization.access.organizationId,
      {
        userId: authorization.access.userId,
        role: authorization.access.role,
        ipAddress: authorization.access.ipAddress,
        userAgent: authorization.access.userAgent,
      }
    );

    const result = await checkMissingRecords(config, {
      organizationId: authorization.access.organizationId,
      oracle: {
        owner: oracleOwner,
        table: oracleTable,
        keyColumn: oracleKey,
      },
      postgres: {
        table: pgTable as SyncablePgTable,
        keyColumn: pgKey,
      },
      options,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof SyncCheckError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof ShoetechUnavailableError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to compare the selected tables.',
      },
      { status: 502 }
    );
  }
}
