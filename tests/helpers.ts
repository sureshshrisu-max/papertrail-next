import sampleOrders from '../data/orders.json';
import { importOrders } from '@/rules/importOrders';
import { viewOrders, type Order, type OrderView } from '@/rules/orders';

export const TODAY = '2027-01-11';
export const sample = (): Order[] => importOrders(sampleOrders);

export function makeOrder(changes: Partial<Order> = {}): Order {
  return {
    reference: 'PT-1',
    customerName: 'Test Customer',
    email: `${changes.reference ?? 'pt-1'}@example.com`,
    service: 'POLICE_CERT',
    receivedOn: '2027-01-08', // due Fri 22 Jan
    stage: 'RECEIVED',
    stageSince: '2027-01-08',
    neededBy: null,
    heldFrom: null,
    holdReason: null,
    ...changes,
  };
}

export const views = (orders: Order[], today = TODAY): OrderView[] => viewOrders(orders, today);
