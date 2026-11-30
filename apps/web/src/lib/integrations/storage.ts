import type { ShoetechConnection } from '@repo/db';

export interface PublicShoetechConnection {
  id: string;
  host: string;
  port: number;
  serviceName: string;
  username: string;
  enabled: boolean;
  status: string;
  lastTestedAt: string | null;
  lastError: string | null;
  hasPassword: boolean;
  updatedAt: string;
}

export function toPublicConnection(
  connection: ShoetechConnection
): PublicShoetechConnection {
  return {
    id: connection.id,
    host: connection.host,
    port: connection.port,
    serviceName: connection.serviceName,
    username: connection.username,
    enabled: connection.enabled,
    status: connection.status,
    lastTestedAt: connection.lastTestedAt
      ? new Date(connection.lastTestedAt).toISOString()
      : null,
    lastError: connection.lastError,
    hasPassword: Boolean(connection.secretId),
    updatedAt: new Date(connection.updatedAt).toISOString(),
  };
}
