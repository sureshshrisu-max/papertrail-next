import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { SERVICE_CODES } from '../rules/orders';
import { CHANGE_TYPES, STAGES, STEPS } from '../rules/stages';

// Days are stored as "YYYY-MM-DD" text, because a day has no time zone.
// `enum` only sets the TypeScript type. The checks are what make SQLite refuse a bad value.

export const orders = sqliteTable(
  'orders',
  {
    reference: text('reference').primaryKey(),
    customerName: text('customer_name').notNull(),
    email: text('email').notNull(),
    service: text('service', { enum: SERVICE_CODES }).notNull(),
    receivedOn: text('received_on').notNull(),
    stage: text('stage', { enum: STAGES }).notNull(),
    stageSince: text('stage_since').notNull(),
    neededBy: text('needed_by'),
    heldFrom: text('held_from', { enum: STEPS }),
    holdReason: text('hold_reason'),
  },
  (table) => [
    check(
      'known_stage',
      sql`${table.stage} in ('RECEIVED', 'DOCS_CHECKED', 'SUBMITTED', 'ISSUED', 'DELIVERED', 'ON_HOLD')`,
    ),
    check('held_from_only_on_hold', sql`(${table.stage} = 'ON_HOLD') = (${table.heldFrom} is not null)`),
  ],
);

/** One row for each change made in the app. Rows are only ever added. */
export const history = sqliteTable(
  'history',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderReference: text('order_reference')
      .notNull()
      .references(() => orders.reference),
    type: text('type', { enum: CHANGE_TYPES }).notNull(),
    fromStage: text('from_stage', { enum: STAGES }).notNull(),
    toStage: text('to_stage', { enum: STAGES }).notNull(),
    /** The hold reason, or what was said when chasing. */
    note: text('note'),
    actor: text('actor').notNull(),
    /** "YYYY-MM-DD HH:MM" in the team's time zone. */
    at: text('at').notNull(),
  },
  (table) => [index('history_order').on(table.orderReference)],
);

export type HistoryRow = typeof history.$inferSelect;
