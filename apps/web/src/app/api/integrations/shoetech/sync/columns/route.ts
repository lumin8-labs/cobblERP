import { NextResponse } from 'next/server';
import { requireSecretAccess } from '@/lib/secrets/access';
import { listOracleColumns } from '@/lib/integrations/oracle-catalog';
import {
  isSyncablePgTable,
  listPostgresColumns,
} from '@/lib/integrations/postgres-catalog';
import {
  loadShoetechConfig,
  ShoetechUnavailableError,
} from '@/lib/integrations/shoetech-connection';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET(request: Request) {
  const authorization = await requireSecretAccess();
  if (!authorization.ok) {
    return NextResponse.json(
      { success: false, error: authorization.error },
      { status: authorization.status }
    );
  }

  const { searchParams } = new URL(request.url);
  const side = searchParams.get('side');
  const table = searchParams.get('table') ?? '';

  if (side === 'postgres') {
    if (!table || !isSyncablePgTable(table)) {
      return NextResponse.json(
        { success: false, error: 'Choose a supported Postgres table.' },
        { status: 400 }
      );
    }
    try {
      const columns = await listPostgresColumns(table);
      return NextResponse.json({ success: true, data: { columns } });
    } catch (error) {
      return NextResponse.json(
        {
          success: false,
          error:
            error instanceof Error
              ? error.message
              : 'Unable to read Postgres columns.',
        },
        { status: 500 }
      );
    }
  }

  if (side === 'oracle') {
    const owner = searchParams.get('owner') ?? '';
    if (!owner || !table) {
      return NextResponse.json(
        { success: false, error: 'Choose an Oracle owner and table.' },
        { status: 400 }
      );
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
      const columns = await listOracleColumns(config, owner, table);
      return NextResponse.json({ success: true, data: { columns } });
    } catch (error) {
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
              : 'Unable to read Oracle columns.',
        },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    { success: false, error: 'Specify side=oracle or side=postgres.' },
    { status: 400 }
  );
}
