import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';

config({ path: new URL('../../../.env', import.meta.url) });

const { db, eq, organizationSecrets, organizationSecretEvents } = await import(
  '@repo/db'
);
const { parseMasterKeys, rewrapSecretValue } = await import('@repo/secrets');

const args = process.argv.slice(2);
const from = args.find((arg) => arg.startsWith('--from='))?.split('=')[1];
const to = args.find((arg) => arg.startsWith('--to='))?.split('=')[1];
const dryRun = args.includes('--dry-run');

if (!from || !to) {
  console.error('Usage: pnpm secrets:rotate --from=v1 --to=v2 [--dry-run]');
  process.exit(1);
}

const masterKeys = parseMasterKeys();
if (!masterKeys.keys.has(from)) {
  console.error(`Master key "${from}" is not present in SECRETS_MASTER_KEYS.`);
  process.exit(1);
}
if (!masterKeys.keys.has(to)) {
  console.error(`Master key "${to}" is not present in SECRETS_MASTER_KEYS.`);
  process.exit(1);
}

const rows = await db
  .select()
  .from(organizationSecrets)
  .where(eq(organizationSecrets.keyId, from));

console.log(
  `${dryRun ? '[dry-run] ' : ''}Found ${rows.length} secret(s) wrapped with "${from}".`
);

let rotated = 0;
let failed = 0;

for (const row of rows) {
  try {
    const nextCiphertext = rewrapSecretValue(
      row.ciphertext,
      {
        organizationId: row.organizationId,
        kind: row.kind,
        name: row.name,
      },
      to,
      masterKeys
    );

    if (!dryRun) {
      await db
        .update(organizationSecrets)
        .set({
          ciphertext: nextCiphertext,
          keyId: to,
          updatedAt: new Date(),
        })
        .where(eq(organizationSecrets.id, row.id));

      await db.insert(organizationSecretEvents).values({
        id: randomUUID(),
        organizationId: row.organizationId,
        secretId: row.id,
        kind: row.kind,
        name: row.name,
        action: 'rotated',
        metadata: JSON.stringify({ from, to }),
        createdAt: new Date(),
      });
    }

    rotated += 1;
  } catch (error) {
    failed += 1;
    console.error(
      `Failed to rotate secret ${row.kind}/${row.name}:`,
      error instanceof Error ? error.message : 'unknown error'
    );
  }
}

console.log(
  `${dryRun ? '[dry-run] ' : ''}Rotated ${rotated} secret(s); ${failed} failed.`
);
