import { formatDay } from '@/rules/dates';
import type { OrderView, Status } from '@/rules/orders';
import { STAGE_LABELS } from '@/rules/stages';

const STATUS_LABELS: Record<Status, string> = {
  LATE: 'Late',
  AT_RISK: 'At risk',
  ON_TRACK: 'On track',
  DELIVERED: 'Delivered',
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge ${status.toLowerCase()}`}>{STATUS_LABELS[status]}</span>;
}

export function stageText(order: OrderView): string {
  if (order.stage !== 'ON_HOLD') return STAGE_LABELS[order.stage];
  return `On hold (was: ${STAGE_LABELS[order.heldFrom!]})`;
}

/** Things about an order that a person should look at. Nothing to say about a delivered one. */
export function warningsFor(order: OrderView): string[] {
  if (order.stage === 'DELIVERED') return [];
  const warnings: string[] = [];
  if (order.neededSooner) {
    warnings.push(`Customer needs it by ${formatDay(order.neededSooner)}, before our due date`);
  }
  if (order.lookalikes.length > 0) {
    warnings.push(`Looks like the same order as ${order.lookalikes.join(', ')}`);
  }
  if (order.stage === 'ON_HOLD' && !order.holdReason) {
    warnings.push('On hold with no reason recorded');
  }
  return warnings;
}

export function Warnings({ order }: { order: OrderView }) {
  return warningsFor(order).map((text) => (
    <div className="warning" key={text}>
      {text}
    </div>
  ));
}
