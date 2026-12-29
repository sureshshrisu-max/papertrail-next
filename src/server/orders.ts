import { and, desc, eq, inArray, max } from 'drizzle-orm';
import { DAILY_LIST_SIZE, now, today } from '../config';
import { getDb } from '../db/client';
import { history, orders, type HistoryRow } from '../db/schema';
import { toCustomerView, type CustomerView } from '../rules/customerView';
import { buildDailyList, type FollowUp } from '../rules/dailyList';
import { cleanEmail, cleanReference } from '../rules/importOrders';
import { viewOrders, type OrderView, type Status } from '../rules/orders';
import { RuleError, STAGE_LABELS, applyChange, type Change, type Stage } from '../rules/stages';

export class NotFoundError extends Error {}

export const STATUS_FILTERS = ['LATE_OR_AT_RISK', 'LATE', 'AT_RISK'] as const;
export interface OrderFilter {
  stage?: Stage;
  status?: (typeof STATUS_FILTERS)[number];
}

const allOrders = (): OrderView[] => viewOrders(getDb().select().from(orders).all(), today());

/** Earliest due date first, with delivered orders at the end. */
export function listOrders({ stage, status }: OrderFilter = {}): OrderView[] {
  const statuses: (Status | undefined)[] = status === 'LATE_OR_AT_RISK' ? ['LATE', 'AT_RISK'] : [status];
  return allOrders()
    .filter((order) => !stage || order.stage === stage)
    .filter((order) => !status || statuses.includes(order.status))
    .sort(
      (a, b) =>
        Number(a.stage === 'DELIVERED') - Number(b.stage === 'DELIVERED') ||
        a.dueDate.localeCompare(b.dueDate) ||
        a.reference.localeCompare(b.reference),
    );
}

export function getOrder(reference: string): { order: OrderView; history: HistoryRow[] } {
  const wanted = cleanReference(reference);
  const order = allOrders().find((o) => o.reference === wanted);
  if (!order) throw new NotFoundError(`There is no order ${wanted}.`);

  const entries = getDb()
    .select()
    .from(history)
    .where(eq(history.orderReference, wanted))
    .orderBy(desc(history.id))
    .all();
  return { order, history: entries };
}

/**
 * The only way an order changes. `from` is the stage the person was looking at. If the order has
 * moved since, the change is refused: two people pressing "next" together must not skip a step.
 * The check, the update and the history row share one transaction, so all of them happen or none.
 */
export function changeOrder(reference: string, change: Change, from: Stage, actor: string): void {
  getDb().transaction(
    (tx) => {
      const wanted = cleanReference(reference);
      const order = tx.select().from(orders).where(eq(orders.reference, wanted)).get();
      if (!order) throw new NotFoundError(`There is no order ${wanted}.`);
      if (order.stage !== from) {
        throw new RuleError(
          `This order is now "${STAGE_LABELS[order.stage]}", not "${STAGE_LABELS[from]}". Someone may have just changed it. Check it and try again.`,
        );
      }

      const next = applyChange(order, change);
      if (next.stage !== order.stage) {
        tx.update(orders)
          .set({ ...next, stageSince: today() })
          .where(eq(orders.reference, wanted))
          .run();
      }
      tx.insert(history)
        .values({
          orderReference: wanted,
          type: change.type,
          fromStage: order.stage,
          toStage: next.stage,
          note: noteFor(change, order.holdReason),
          actor,
          at: now(),
        })
        .run();
    },
    { behavior: 'immediate' },
  );
}

function noteFor(change: Change, holdReason: string | null): string | null {
  switch (change.type) {
    case 'HOLD':
      return change.reason.trim();
    case 'FOLLOW_UP':
      return change.note.trim();
    case 'RELEASE':
      // The order forgets its reason when the hold ends, so the history keeps it.
      return holdReason;
    case 'ADVANCE':
      return null;
  }
}

/** Orders whose latest change is a follow-up. Once the order moves, an old follow-up means nothing. */
function openFollowUps(): Map<string, FollowUp> {
  const db = getDb();
  const latest = db.select({ id: max(history.id) }).from(history).groupBy(history.orderReference);
  const rows = db
    .select()
    .from(history)
    .where(and(eq(history.type, 'FOLLOW_UP'), inArray(history.id, latest)))
    .all();
  return new Map(
    rows.map((r) => [r.orderReference, { on: r.at.slice(0, 10), actor: r.actor, note: r.note ?? '' }]),
  );
}

export function getDailyList() {
  return buildDailyList(allOrders(), openFollowUps(), today(), DAILY_LIST_SIZE);
}

/** A wrong email and an unknown reference fail the same way, so nobody can probe for orders. */
export function getCustomerView(reference: string, email: string): CustomerView {
  const order = getDb()
    .select()
    .from(orders)
    .where(and(eq(orders.reference, cleanReference(reference)), eq(orders.email, cleanEmail(email))))
    .get();
  if (!order) {
    throw new NotFoundError('We could not find an order with that reference and email. Please check both.');
  }
  return toCustomerView(order, today());
}
