import { NextResponse } from 'next/server';
import { db, eq, shoetechConnections } from '@repo/db';
import { requireSecretAccess } from '@/lib/secrets/access';
import {
  SHOETECH_PASSWORD_SECRET,
  SHOETECH_SECRET_KIND,
} from '@/lib/secrets/constants';
import { SecretNotFoundError, readSecretValue } from '@/lib/secrets/store';
import { testShoetechConnection } from '@/lib/integrations/shoetech';
import { validateShoetechInput } from '@/lib/integrations/validation';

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

  const body = await request.json().catch(() => null);
  const parsed = validateShoetechInput(body, { passwordOptional: true });
  if (!parsed.ok) {
    return NextResponse.json(
      { success: false, errors: parsed.errors },
      { status: 400 }
    );
  }

  try {
    const [stored] = await db
      .select()
      .from(shoetechConnections)
      .where(
        eq(
          shoetechConnections.organizationId,
          authorization.access.organizationId
        )
      )
      .limit(1);

    const matchesStored =
      Boolean(stored) &&
      stored!.host === parsed.value.host &&
      stored!.port === parsed.value.port &&
      stored!.serviceName === parsed.value.serviceName &&
      stored!.username === parsed.value.username;

    let password = parsed.value.password;
    if (!password) {
      if (!stored || !matchesStored) {
        return NextResponse.json(
          {
            success: false,
            errors: {
              password: 'Enter the password to test this connection.',
            },
          },
          { status: 400 }
        );
      }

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
              errors: {
                password:
                  'The stored password is missing. Enter it again and save the connection.',
              },
            },
            { status: 400 }
          );
        }
        throw error;
      }
    }

    const result = await testShoetechConnection({
      host: parsed.value.host,
      port: parsed.value.port,
      serviceName: parsed.value.serviceName,
      username: parsed.value.username,
      password,
    });

    if (stored && matchesStored) {
      const now = new Date();
      await db
        .update(shoetechConnections)
        .set({
          status: result.ok ? 'connected' : 'failed',
          lastTestedAt: now,
          lastError: result.ok ? null : result.error?.slice(0, 1000) ?? null,
          updatedAt: now,
        })
        .where(eq(shoetechConnections.id, stored.id));
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to test the Shoetech connection.',
      },
      { status: 500 }
    );
  }
}
