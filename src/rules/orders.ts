import { addWorkingDays, type Day } from './dates';
import type { StageState } from './stages';

export const SERVICE_CODES = ['POLICE_CERT', 'APOSTILLE', 'FINGERPRINT'] as const;
export type Service = (typeof SERVICE_CODES)[number];

export const SERVICES: Record<Service, { label: string; targetDays: number }> = {
  POLICE_CERT: { label: 'Police certificate', targetDays: 10 },
  APOSTILLE: { label: 'Apostille', targetDays: 7 },
  FINGERPRINT: { label: 'Fingerprinting', targetDays: 3 },
};

/** An order as it is stored. */
export interface Order extends StageState {
  reference: string;
  customerName: string;
  email: string;
  service: Service;
  receivedOn: Day;
  stageSince: Day;
  neededBy: Day | null;
}

export type Status = 'LATE' | 'AT_RISK' | 'ON_TRACK' | 'DELIVERED';

/** An order with everything worked out from it. None of this is stored, so it is never out of date. */
export interface OrderView extends Order {
  dueDate: Day;
  status: Status;
  /** The customer's date, when it comes before our own due date. */
  neededSooner: Day | null;
  /** Orders with the same email, service and received date: probably entered twice. */
  lookalikes: string[];
}

export const AT_RISK_DAYS = 2;

export function dueDateOf(order: Pick<Order, 'service' | 'receivedOn'>): Day {
  return addWorkingDays(order.receivedOn, SERVICES[order.service].targetDays);
}

/** A hold does not stop the clock, so an order on hold can be late like any other. */
export function statusOf(order: Pick<Order, 'stage' | 'service' | 'receivedOn'>, today: Day): Status {
  const dueDate = dueDateOf(order);
  if (order.stage === 'DELIVERED') return 'DELIVERED';
  if (dueDate < today) return 'LATE';
  if (dueDate <= addWorkingDays(today, AT_RISK_DAYS)) return 'AT_RISK';
  return 'ON_TRACK';
}

export function viewOrders(orders: Order[], today: Day): OrderView[] {
  const fingerprint = (o: Order) => [o.email, o.service, o.receivedOn].join('|');
  const groups = Map.groupBy(orders, fingerprint);

  return orders.map((order) => {
    const dueDate = dueDateOf(order);
    return {
      ...order,
      dueDate,
      status: statusOf(order, today),
      neededSooner: order.neededBy !== null && order.neededBy < dueDate ? order.neededBy : null,
      lookalikes: groups
        .get(fingerprint(order))!
        .map((o) => o.reference)
        .filter((reference) => reference !== order.reference),
    };
  });
}
