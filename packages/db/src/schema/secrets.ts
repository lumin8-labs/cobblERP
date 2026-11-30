import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { organization, user } from './auth';

export const organizationSecrets = pgTable('organization_secrets', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id')
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  ciphertext: text('ciphertext').notNull(),
  keyId: text('key_id').notNull(),
  version: integer('version').notNull().default(1),
  createdBy: text('created_by').references(() => user.id, {
    onDelete: 'set null',
  }),
  updatedBy: text('updated_by').references(() => user.id, {
    onDelete: 'set null',
  }),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (table) => [
  uniqueIndex('uq_organization_secrets_org_kind_name').on(
    table.organizationId,
    table.kind,
    table.name
  ),
  index('idx_organization_secrets_org').on(table.organizationId),
]);

export const organizationSecretEvents = pgTable('organization_secret_events', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id')
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' }),
  secretId: text('secret_id').references(() => organizationSecrets.id, {
    onDelete: 'set null',
  }),
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  action: text('action').notNull(),
  actorId: text('actor_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  actorRole: text('actor_role'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  metadata: text('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (table) => [
  index('idx_secret_events_org_created').on(
    table.organizationId,
    table.createdAt
  ),
  index('idx_secret_events_secret').on(table.secretId),
]);

export type OrganizationSecret = typeof organizationSecrets.$inferSelect;
export type NewOrganizationSecret = typeof organizationSecrets.$inferInsert;
export type OrganizationSecretEvent =
  typeof organizationSecretEvents.$inferSelect;
