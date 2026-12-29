import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChangeOrder } from '@/components/ChangeOrder';
import { StatusBadge, Warnings, stageText } from '@/components/badges';
import type { HistoryRow } from '@/db/schema';
import { formatDay } from '@/rules/dates';
import { SERVICES } from '@/rules/orders';
import { STAGE_LABELS } from '@/rules/stages';
import { NotFoundError, getOrder } from '@/server/orders';

type Props = { params: Promise<{ reference: string }> };

function describe(entry: HistoryRow): string {
  switch (entry.type) {
    case 'ADVANCE':
      return `Moved from ${STAGE_LABELS[entry.fromStage]} to ${STAGE_LABELS[entry.toStage]}`;
    case 'HOLD':
      return `Put on hold at ${STAGE_LABELS[entry.fromStage]}: ${entry.note}`;
    case 'RELEASE':
      return `Taken off hold, back to ${STAGE_LABELS[entry.toStage]} (hold reason: ${entry.note ?? 'none recorded'})`;
    case 'FOLLOW_UP':
      return `Chased: ${entry.note}`;
  }
}

function load(reference: string) {
  try {
    return getOrder(reference);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}

export default async function OrderPage({ params }: Props) {
  const { order, history } = load((await params).reference);

  return (
    <>
      <p>
        <Link href="/">All orders</Link>
      </p>
      <h1>
        {order.reference} <StatusBadge status={order.status} />
      </h1>
      <Warnings order={order} />

      <dl>
        <dt>Stage</dt>
        <dd>
          {stageText(order)}, since {formatDay(order.stageSince)}
        </dd>
        {order.stage === 'ON_HOLD' && (
          <>
            <dt>Hold reason</dt>
            <dd>{order.holdReason ?? 'None recorded'}</dd>
          </>
        )}
        <dt>Service</dt>
        <dd>{SERVICES[order.service].label}</dd>
        <dt>Received</dt>
        <dd>{formatDay(order.receivedOn)}</dd>
        <dt>Due</dt>
        <dd>
          {formatDay(order.dueDate)} ({SERVICES[order.service].targetDays} working days)
        </dd>
        <dt>Customer needs it by</dt>
        <dd>{order.neededBy ? formatDay(order.neededBy) : 'Not given'}</dd>
        <dt>Customer</dt>
        <dd>
          {order.customerName}, {order.email}
        </dd>
      </dl>

      <ChangeOrder reference={order.reference} stage={order.stage} heldFrom={order.heldFrom} />

      <h2>History</h2>
      {history.length === 0 ? (
        <p className="quiet">No changes have been made in this app yet.</p>
      ) : (
        <ul className="history">
          {history.map((entry) => (
            <li key={entry.id}>
              {describe(entry)}
              <div className="quiet">
                {entry.actor}, {formatDay(entry.at.slice(0, 10))} at {entry.at.slice(11)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
