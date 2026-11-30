import { NextResponse } from 'next/server';
import { db, eq, shoetechConnections } from '@repo/db';
import { requireSecretAccess } from '@/lib/secrets/access';
import {
  SHOETECH_PASSWORD_SECRET,
  SHOETECH_SECRET_KIND,
} from '@/lib/secrets/constants';
import { SecretNotFoundError, readSecretValue } from '@/lib/secrets/store';
import { runReadOnlyQuery } from '@/lib/integrations/shoetech';
import {
  MAX_QUERY_ROWS,
  ReadOnlySqlError,
} from '@/lib/integrations/sql-guard';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const authorization = await requireSecretAccess();
  if (!authorization.ok) {
    return NextResponse.json(
      { success: false, error: authorization.error },
      { status: authorization.status }
    );
  }

  const actor = {
    userId: authorization.access.userId,
    role: authorization.access.role,
    ipAddress: authorization.access.ipAddress,
    userAgent: authorization.access.userAgent,
  };

  const body = (await request.json().catch(() => ({}))) as {
    sql?: unknown;
    maxRows?: unknown;
  };

  if (typeof body.sql !== 'string' || !body.sql.trim()) {
    return NextResponse.json(
      { success: false, error: 'Enter a SQL query to run.' },
      { status: 400 }
    );
  }

  const requestedRows = Number(body.maxRows);
  const maxRows = Number.isFinite(requestedRows)
    ? Math.min(MAX_QUERY_ROWS, Math.max(1, Math.trunc(requestedRows)))
    : MAX_QUERY_ROWS;

  try {
    const [connection] = await db
      .select()
      .from(shoetechConnections)
      .where(
        eq(
          shoetechConnections.organizationId,
          authorization.access.organizationId
        )
      )
      .limit(1);

    if (!connection) {
      return NextResponse.json(
        {
          success: false,
          error: 'No Shoetech connection is configured for this workspace.',
        },
        { status: 404 }
      );
    }

    if (!connection.enabled) {
      return NextResponse.json(
        {
          success: false,
          error: 'The Shoetech connection is turned off for this workspace.',
        },
        { status: 409 }
      );
    }

    let password: string;
    try {
      password = await readSecretValue({
        organizationId: authorization.access.organizationId,
        kind: SHOETECH_SECRET_KIND,
        name: SHOETECH_PASSWORD_SECRET,
        actor,
      });
    } catch (error) {
      if (error instanceof SecretNotFoundError) {
        return NextResponse.json(
          {
            success: false,
            error:
              'The stored Shoetech password is missing. Save the connection again.',
          },
          { status: 409 }
        );
      }
      throw error;
    }

    const startedAt = Date.now();
    const result = await runReadOnlyQuery(
      {
        host: connection.host,
        port: connection.port,
        serviceName: connection.serviceName,
        username: connection.username,
        password,
      },
      body.sql,
      maxRows
    );

    return NextResponse.json({
      success: true,
      data: { ...result, durationMs: Date.now() - startedAt },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to run the query.';
    return NextResponse.json(
      { success: false, error: message },
      { status: error instanceof ReadOnlySqlError ? 400 : 502 }
    );
  }
}
