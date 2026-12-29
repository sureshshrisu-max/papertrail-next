import Link from 'next/link';
import { StatusBadge, stageText } from '@/components/badges';
import { DAILY_LIST_SIZE } from '@/config';
import { FOLLOW_UP_REST_DAYS } from '@/rules/dailyList';
import { SERVICES } from '@/rules/orders';
import { getDailyList } from '@/server/orders';

export default function TodayPage() {
  const { picks, skipped } = getDailyList();
  return (
    <>
      <h1>Today&rsquo;s list</h1>
      <p className="quiet">
        Up to {DAILY_LIST_SIZE} orders where your work matters most today. Late or at-risk documents that only need
        sending come first, then the orders with the least time for the steps they have left. After you
        chase someone, record it on the order: it leaves this list for {FOLLOW_UP_REST_DAYS} working days.
      </p>

      {picks.length === 0 && <p>Nothing needs you today.</p>}
      <ol className="picks">
        {picks.map(({ order, task, because }) => (
          <li key={order.reference}>
            <div>
              <Link href={`/orders/${order.reference}`}>
                {order.reference}: {task}
              </Link>{' '}
              <StatusBadge status={order.status} />
            </div>
            <div>{because}</div>
            <div className="quiet">
              {order.customerName}, {SERVICES[order.service].label}, {stageText(order)}
              {order.lookalikes.length > 0 && `. Looks like the same order as ${order.lookalikes.join(', ')}`}
            </div>
          </li>
        ))}
      </ol>

      {skipped.length > 0 && (
        <>
          <h2>Left out today</h2>
          <ul className="picks">
            {skipped.map(({ order, because }) => (
              <li key={order.reference}>
                <Link href={`/orders/${order.reference}`}>
                  {order.reference}, {order.customerName}
                </Link>
                <div className="quiet">{because}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
