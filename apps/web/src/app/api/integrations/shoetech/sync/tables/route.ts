import { NextResponse } from 'next/server';
import { requireSecretAccess } from '@/lib/secrets/access';
import { listOracleTables } from '@/lib/integrations/oracle-catalog';
import { listPostgresTables } from '@/lib/integrations/postgres-catalog';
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

  if (side === 'postgres') {
    return NextResponse.json({
      success: true,
      data: {
        owners: [],
        tables: listPostgresTables(),
        truncated: false,
      },
    });
  }

  if (side !== 'oracle') {
    return NextResponse.json(
      { success: false, error: 'Specify side=oracle or side=postgres.' },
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

    const data = await listOracleTables(config, {
      owner: searchParams.get('owner') || undefined,
      search: searchParams.get('q') || undefined,
    });

    return NextResponse.json({ success: true, data });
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
            : 'Unable to read the Oracle table catalog.',
      },
      { status: 502 }
    );
  }
}
