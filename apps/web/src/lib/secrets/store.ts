import { randomUUID } from 'node:crypto';
import {
  and,
  db,
  eq,
  organizationSecretEvents,
  organizationSecrets,
} from '@repo/db';
import {
  decryptSecretValue,
  encryptSecretValue,
  getPayloadKeyId,
  type SecretContext,
} from '@repo/secrets';
import { SECRET_KEY_PATTERN } from './constants';

export interface SecretActor {
  userId?: string | null;
  role?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface SecretMetadata {
  id: string;
  kind: string;
  name: string;
  version: number;
  lastUsedAt: string | null;
  updatedAt: string;
}

export class SecretNotFoundError extends Error {
  constructor(kind: string, name: string) {
    super(`No secret "${kind}/${name}" is stored for this workspace.`);
    this.name = 'SecretNotFoundError';
  }
}

function assertSecretKey(kind: string, name: string) {
  if (!SECRET_KEY_PATTERN.test(kind)) {
    throw new Error('Secret kind contains unsupported characters.');
  }
  if (!SECRET_KEY_PATTERN.test(name)) {
    throw new Error('Secret name contains unsupported characters.');
  }
}

function toSecretContext(
  organizationId: string,
  kind: string,
  name: string
): SecretContext {
  assertSecretKey(kind, name);
  return { organizationId, kind, name };
}

async function recordEvent(input: {
  organizationId: string;
  secretId?: string | null;
  kind: string;
  name: string;
  action: string;
  actor?: SecretActor;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.insert(organizationSecretEvents).values({
      id: randomUUID(),
      organizationId: input.organizationId,
      secretId: input.secretId ?? null,
      kind: input.kind,
      name: input.name,
      action: input.action,
      actorId: input.actor?.userId ?? null,
      actorRole: input.actor?.role ?? null,
      ipAddress: input.actor?.ipAddress ?? null,
      userAgent: input.actor?.userAgent ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      createdAt: new Date(),
    });
  } catch (error) {
    console.error(
      '[secrets] audit event could not be recorded:',
      error instanceof Error ? error.message : 'unknown error'
    );
  }
}

export async function upsertSecret(input: {
  organizationId: string;
  kind: string;
  name: string;
  value: string;
  actor?: SecretActor;
}): Promise<SecretMetadata> {
  const context = toSecretContext(
    input.organizationId,
    input.kind,
    input.name
  );
  const ciphertext = encryptSecretValue(input.value, context);
  const keyId = getPayloadKeyId(ciphertext);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(organizationSecrets)
    .where(
      and(
        eq(organizationSecrets.organizationId, input.organizationId),
        eq(organizationSecrets.kind, input.kind),
        eq(organizationSecrets.name, input.name)
      )
    )
    .limit(1);

  let saved;

  if (existing) {
    [saved] = await db
      .update(organizationSecrets)
      .set({
        ciphertext,
        keyId,
        version: existing.version + 1,
        updatedBy: input.actor?.userId ?? null,
        updatedAt: now,
      })
      .where(eq(organizationSecrets.id, existing.id))
      .returning();
  } else {
    [saved] = await db
      .insert(organizationSecrets)
      .values({
        id: randomUUID(),
        organizationId: input.organizationId,
        kind: input.kind,
        name: input.name,
        ciphertext,
        keyId,
        version: 1,
        createdBy: input.actor?.userId ?? null,
        updatedBy: input.actor?.userId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
  }

  await recordEvent({
    organizationId: input.organizationId,
    secretId: saved.id,
    kind: input.kind,
    name: input.name,
    action: existing ? 'updated' : 'created',
    actor: input.actor,
    metadata: { version: saved.version },
  });

  return {
    id: saved.id,
    kind: saved.kind,
    name: saved.name,
    version: saved.version,
    lastUsedAt: saved.lastUsedAt
      ? new Date(saved.lastUsedAt).toISOString()
      : null,
    updatedAt: new Date(saved.updatedAt).toISOString(),
  };
}

export async function readSecretValue(input: {
  organizationId: string;
  kind: string;
  name: string;
  actor?: SecretActor;
}): Promise<string> {
  const [row] = await db
    .select()
    .from(organizationSecrets)
    .where(
      and(
        eq(organizationSecrets.organizationId, input.organizationId),
        eq(organizationSecrets.kind, input.kind),
        eq(organizationSecrets.name, input.name)
      )
    )
    .limit(1);

  if (!row) {
    throw new SecretNotFoundError(input.kind, input.name);
  }

  const value = decryptSecretValue(
    row.ciphertext,
    toSecretContext(input.organizationId, input.kind, input.name)
  );

  try {
    await db
      .update(organizationSecrets)
      .set({ lastUsedAt: new Date() })
      .where(eq(organizationSecrets.id, row.id));
  } catch (error) {
    console.error(
      '[secrets] last-used timestamp could not be updated:',
      error instanceof Error ? error.message : 'unknown error'
    );
  }

  await recordEvent({
    organizationId: input.organizationId,
    secretId: row.id,
    kind: input.kind,
    name: input.name,
    action: 'used',
    actor: input.actor,
  });

  return value;
}

export async function deleteSecret(input: {
  organizationId: string;
  kind: string;
  name: string;
  actor?: SecretActor;
}): Promise<boolean> {
  const [deleted] = await db
    .delete(organizationSecrets)
    .where(
      and(
        eq(organizationSecrets.organizationId, input.organizationId),
        eq(organizationSecrets.kind, input.kind),
        eq(organizationSecrets.name, input.name)
      )
    )
    .returning({ id: organizationSecrets.id });

  if (!deleted) return false;

  await recordEvent({
    organizationId: input.organizationId,
    secretId: deleted.id,
    kind: input.kind,
    name: input.name,
    action: 'deleted',
    actor: input.actor,
  });

  return true;
}

export async function listSecretMetadata(
  organizationId: string
): Promise<SecretMetadata[]> {
  const rows = await db
    .select({
      id: organizationSecrets.id,
      kind: organizationSecrets.kind,
      name: organizationSecrets.name,
      version: organizationSecrets.version,
      lastUsedAt: organizationSecrets.lastUsedAt,
      updatedAt: organizationSecrets.updatedAt,
    })
    .from(organizationSecrets)
    .where(eq(organizationSecrets.organizationId, organizationId));

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    version: row.version,
    lastUsedAt: row.lastUsedAt
      ? new Date(row.lastUsedAt).toISOString()
      : null,
    updatedAt: new Date(row.updatedAt).toISOString(),
  }));
}

export async function recordAccessDenied(input: {
  organizationId: string;
  kind: string;
  name: string;
  actor?: SecretActor;
}) {
  await recordEvent({
    organizationId: input.organizationId,
    kind: input.kind,
    name: input.name,
    action: 'access_denied',
    actor: input.actor,
  });
}
