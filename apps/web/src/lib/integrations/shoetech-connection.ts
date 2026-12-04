import { db, eq, shoetechConnections } from '@repo/db';
import {
  SecretNotFoundError,
  readSecretValue,
  type SecretActor,
} from '@/lib/secrets/store';
import {
  SHOETECH_PASSWORD_SECRET,
  SHOETECH_SECRET_KIND,
} from '@/lib/secrets/constants';
import type { OracleConnectionConfig } from './shoetech';

export class ShoetechUnavailableError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ShoetechUnavailableError';
    this.status = status;
  }
}

export async function loadShoetechConfig(
  organizationId: string,
  actor: SecretActor
): Promise<OracleConnectionConfig> {
  const [connection] = await db
    .select()
    .from(shoetechConnections)
    .where(eq(shoetechConnections.organizationId, organizationId))
    .limit(1);

  if (!connection) {
    throw new ShoetechUnavailableError(
      'No Shoetech connection is configured for this workspace.',
      404
    );
  }

  if (!connection.enabled) {
    throw new ShoetechUnavailableError(
      'The Shoetech connection is turned off for this workspace.',
      409
    );
  }

  let password: string;
  try {
    password = await readSecretValue({
      organizationId,
      kind: SHOETECH_SECRET_KIND,
      name: SHOETECH_PASSWORD_SECRET,
      actor,
    });
  } catch (error) {
    if (error instanceof SecretNotFoundError) {
      throw new ShoetechUnavailableError(
        'The stored Shoetech password is missing. Save the connection again.',
        409
      );
    }
    throw error;
  }

  return {
    host: connection.host,
    port: connection.port,
    serviceName: connection.serviceName,
    username: connection.username,
    password,
  };
}
