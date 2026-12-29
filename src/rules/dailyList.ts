import { addWorkingDays, formatDay, workingDaysBetween, type Day } from './dates';
import { AT_RISK_DAYS, type OrderView } from './orders';
import { isWaitingOnOthers, stepsToGo } from './stages';

/** After chasing someone, give them this many working days to answer before chasing again. */
export const FOLLOW_UP_REST_DAYS = 2;

export interface FollowUp {
  on: Day;
  actor: string;
  note: string;
}

export interface Pick {
  order: OrderView;
  task: string;
  because: string;
}

export interface Skipped {
  order: OrderView;
  because: string;
}

/** The date that matters most: ours, or the customer's if it comes first. */
export const deadlineOf = (order: OrderView): Day => order.neededSooner ?? order.dueDate;

/**
 * Working days until the deadline, minus one for each step still to do. An order due tomorrow
 * with four steps to go is in more trouble than one due today that only needs posting.
 */
export function spareDays(order: OrderView, today: Day): number {
  return workingDaysBetween(today, deadlineOf(order)) - stepsToGo(order);
}

/** One step finishes these, so they are the cheapest late orders to fix or prevent. */
function isReadyToSend(order: OrderView, today: Day): boolean {
  return order.stage === 'ISSUED' && deadlineOf(order) <= addWorkingDays(today, AT_RISK_DAYS);
}

function taskFor(order: OrderView): string {
  switch (order.stage) {
    case 'RECEIVED':
      return 'Check the documents';
    case 'DOCS_CHECKED':
      return 'Submit the application';
    case 'SUBMITTED':
      return 'Chase the issuing office';
    case 'ISSUED':
      return 'Send the document';
    case 'ON_HOLD':
      return order.holdReason
        ? `Sort out the hold: ${order.holdReason}`
        : 'Find out why it is on hold (no reason was recorded)';
    case 'DELIVERED':
      return '';
  }
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

export function explain(order: OrderView, today: Day): string {
  const deadline = deadlineOf(order);
  const days = workingDaysBetween(today, deadline);
  const who = order.neededSooner ? 'Customer needs it' : 'Due';

  let when = `${who} ${formatDay(deadline)}, in ${plural(days, 'working day')}`;
  if (deadline === today) when = `${who} today`;
  if (deadline < today) when = `${who} ${formatDay(deadline)}, ${plural(-days, 'working day')} ago`;

  const ours = order.neededSooner ? ` Our own due date is ${formatDay(order.dueDate)}.` : '';
  return `${when}, with ${plural(stepsToGo(order), 'step')} to go.${ours}`;
}

/** Why this order is not worth one of today's slots, or null when it is. */
function reasonToSkip(
  order: OrderView,
  followUp: FollowUp | undefined,
  picks: Pick[],
  today: Day,
): string | null {
  if (followUp && isWaitingOnOthers(order.stage)) {
    const backOn = addWorkingDays(followUp.on, FOLLOW_UP_REST_DAYS);
    if (today < backOn) {
      return `${followUp.actor} chased this on ${formatDay(followUp.on)}: "${followUp.note}". Back on ${formatDay(backOn)}.`;
    }
  }
  if (order.stage === 'SUBMITTED' && spareDays(order, today) > 0) {
    return `With the issuing office, and there is still time. ${explain(order, today)}`;
  }
  const twin = picks.find(
    (p) => p.order.stage === order.stage && order.lookalikes.includes(p.order.reference),
  );
  if (twin) return `Looks like a copy of ${twin.order.reference}. Check them together.`;
  return null;
}

/** Picks the orders where today's work matters most, and says why the others were left out. */
export function buildDailyList(
  orders: OrderView[],
  followUps: Map<string, FollowUp>,
  today: Day,
  size: number,
): { picks: Pick[]; skipped: Skipped[] } {
  const ranked = orders
    .filter((order) => order.stage !== 'DELIVERED')
    .sort(
      (a, b) =>
        Number(isReadyToSend(b, today)) - Number(isReadyToSend(a, today)) ||
        spareDays(a, today) - spareDays(b, today) ||
        deadlineOf(a).localeCompare(deadlineOf(b)) ||
        a.reference.localeCompare(b.reference),
    );

  const picks: Pick[] = [];
  const skipped: Skipped[] = [];
  for (const order of ranked) {
    const because = reasonToSkip(order, followUps.get(order.reference), picks, today);
    if (because) skipped.push({ order, because });
    else if (picks.length < size) picks.push({ order, task: taskFor(order), because: explain(order, today) });
    else skipped.push({ order, because: `The list is full. ${explain(order, today)}` });
  }
  return { picks, skipped };
}
