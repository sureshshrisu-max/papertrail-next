import Form from 'next/form';
import Link from 'next/link';
import { StatusBadge, Warnings, stageText } from '@/components/badges';
import { formatDay } from '@/rules/dates';
import { SERVICES } from '@/rules/orders';
import { STAGES, STAGE_LABELS } from '@/rules/stages';
import { listOrders } from '@/server/orders';
import { orderFilter } from '@/server/requests';

type Props = { searchParams: Promise<Record<string, string | string[]>> };

export default async function OrdersPage({ searchParams }: Props) {
  const query = await searchParams;
  // "Any" sends an empty value. A filter we do not know, from a mistyped link, shows every order.
  const { data: filter = {} } = orderFilter.safeParse({
    stage: query.stage || undefined,
    status: query.status || undefined,
  });
  const orders = listOrders(filter);

  return (
    <>
      <h1>Orders</h1>
      <Form action="/" className="filters" key={JSON.stringify(filter)}>
        <label>
          Stage
          <select name="stage" defaultValue={filter.stage ?? ''}>
            <option value="">Any stage</option>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_LABELS[stage]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Late or at risk
          <select name="status" defaultValue={filter.status ?? ''}>
            <option value="">Show all</option>
            <option value="LATE_OR_AT_RISK">Late or at risk</option>
            <option value="LATE">Late only</option>
            <option value="AT_RISK">At risk only</option>
          </select>
        </label>
        <button>Filter</button>
        <Link href="/">Clear</Link>
      </Form>

      <p className="quiet">
        {orders.length === 1 ? '1 order' : `${orders.length} orders`}, earliest due date first.
      </p>
      {orders.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Service</th>
                <th>Stage</th>
                <th>Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.reference}>
                  <td>
                    <Link href={`/orders/${order.reference}`}>{order.reference}</Link>
                  </td>
                  <td>{order.customerName}</td>
                  <td>{SERVICES[order.service].label}</td>
                  <td>
                    {stageText(order)}
                    <Warnings order={order} />
                  </td>
                  <td className="nowrap">{formatDay(order.dueDate)}</td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
