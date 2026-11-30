import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { db, eq, shoetechConnections } from '@repo/db';
import { requireSecretAccess } from '@/lib/secrets/access';
import {
  SHOETECH_PASSWORD_SECRET,
  SHOETECH_SECRET_KIND,
} from '@/lib/secrets/constants';
import { deleteSecret, upsertSecret } from '@/lib/secrets/store';
import { toPublicConnection } from '@/lib/integrations/storage';
import { validateShoetechInput } from '@/lib/integrations/validation';

export const runtime = 'nodejs';

async function loadConnection(organizationId: string) {
  const [connection] = await db
    .select()
    .from(shoetechConnections)
    .where(eq(shoetechConnections.organizationId, organizationId))
    .limit(1);
  return connection;
}

export async function GET() {
  const authorization = await requireSecretAccess();
  if (!authorization.ok) {
    return NextResponse.json(
      { success: false, error: authorization.error },
      { status: authorization.status }
    );
  }

  try {
    const connection = await loadConnection(
      authorization.access.organizationId
    );
    return NextResponse.json({
      success: true,
      data: connection ? toPublicConnection(connection) : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to load the Shoetech connection.',
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const authorization = await requireSecretAccess();
  if (!authorization.ok) {
    return NextResponse.json(
      { success: false, error: authorization.error },
      { status: authorization.status }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = validateShoetechInput(body, { passwordOptional: true });
  if (!parsed.ok) {
    return NextResponse.json(
      { success: false, errors: parsed.errors },
      { status: 400 }
    );
  }

  try {
    const existing = await loadConnection(
      authorization.access.organizationId
    );

    let secretId = existing?.secretId ?? null;

    if (parsed.value.password) {
      const secret = await upsertSecret({
        organizationId: authorization.access.organizationId,
        kind: SHOETECH_SECRET_KIND,
        name: SHOETECH_PASSWORD_SECRET,
        value: parsed.value.password,
        actor: {
          userId: authorization.access.userId,
          role: authorization.access.role,
          ipAddress: authorization.access.ipAddress,
          userAgent: authorization.access.userAgent,
        },
      });
      secretId = secret.id;
    }

    if (!secretId) {
      return NextResponse.json(
        {
          success: false,
          errors: { password: 'Enter the Oracle password.' },
        },
        { status: 400 }
      );
    }

    const connectionChanged =
      !existing ||
      existing.host !== parsed.value.host ||
      existing.port !== parsed.value.port ||
      existing.serviceName !== parsed.value.serviceName ||
      existing.username !== parsed.value.username;

    const now = new Date();
    let saved;

    if (existing) {
      [saved] = await db
        .update(shoetechConnections)
        .set({
          host: parsed.value.host,
          port: parsed.value.port,
          serviceName: parsed.value.serviceName,
          username: parsed.value.username,
          secretId,
          enabled: parsed.value.enabled,
          status: connectionChanged ? 'untested' : existing.status,
          lastTestedAt: connectionChanged ? null : existing.lastTestedAt,
          lastError: connectionChanged ? null : existing.lastError,
          updatedAt: now,
        })
        .where(eq(shoetechConnections.id, existing.id))
        .returning();
    } else {
      [saved] = await db
        .insert(shoetechConnections)
        .values({
          id: randomUUID(),
          organizationId: authorization.access.organizationId,
          host: parsed.value.host,
          port: parsed.value.port,
          serviceName: parsed.value.serviceName,
          username: parsed.value.username,
          secretId,
          enabled: parsed.value.enabled,
          status: 'untested',
          createdBy: authorization.access.userId,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
    }

    return NextResponse.json({
      success: true,
      data: toPublicConnection(saved),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to save the Shoetech connection.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const authorization = await requireSecretAccess();
  if (!authorization.ok) {
    return NextResponse.json(
      { success: false, error: authorization.error },
      { status: authorization.status }
    );
  }

  try {
    const connection = await loadConnection(
      authorization.access.organizationId
    );

    await deleteSecret({
      organizationId: authorization.access.organizationId,
      kind: SHOETECH_SECRET_KIND,
      name: SHOETECH_PASSWORD_SECRET,
      actor: {
        userId: authorization.access.userId,
        role: authorization.access.role,
        ipAddress: authorization.access.ipAddress,
        userAgent: authorization.access.userAgent,
      },
    });

    if (connection) {
      await db
        .delete(shoetechConnections)
        .where(eq(shoetechConnections.id, connection.id));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to remove the Shoetech connection.',
      },
      { status: 500 }
    );
  }
}
