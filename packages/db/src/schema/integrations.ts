import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { organization, user } from './auth';
import { organizationSecrets } from './secrets';

export const shoetechConnections = pgTable('shoetech_connections', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id')
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' }),
  host: text('host').notNull(),
  port: integer('port').notNull().default(1521),
  serviceName: text('service_name').notNull(),
  username: text('username').notNull(),
  secretId: text('secret_id').references(() => organizationSecrets.id, {
    onDelete: 'set null',
  }),
  enabled: boolean('enabled').notNull().default(false),
  status: text('status').notNull().default('untested'),
  lastTestedAt: timestamp('last_tested_at', { withTimezone: true }),
  lastError: text('last_error'),
  createdBy: text('created_by').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
}, (table) => [
  uniqueIndex('uq_shoetech_connections_org').on(table.organizationId),
]);

export type ShoetechConnection = typeof shoetechConnections.$inferSelect;
export type NewShoetechConnection = typeof shoetechConnections.$inferInsert;
