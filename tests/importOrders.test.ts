import { describe, expect, it } from 'vitest';
import sampleOrders from '../data/orders.json';
import { importOrders } from '@/rules/importOrders';

const good = sampleOrders[0];

describe('importing orders', () => {
  it('cleans up stray spaces and capitals', () => {
    const order = importOrders(sampleOrders).find((o) => o.reference === 'PT-1003');
    expect(order?.email).toBe('mei.tanaka@example.com');
  });

  it('keeps an order whose hold reason is missing', () => {
    const order = importOrders(sampleOrders).find((o) => o.reference === 'PT-1009');
    expect(order).toMatchObject({ stage: 'ON_HOLD', heldFrom: 'DOCS_CHECKED', holdReason: null });
  });

  it.each([
    ['an unknown stage', { stage: 'LOST' }],
    ['a date that does not exist', { receivedOn: '2027-02-30' }],
    ['a hold that does not say where it came from', { stage: 'ON_HOLD', heldFrom: null }],
    ['a missing email', { email: ' ' }],
  ])('stops at %s and names the order', (_problem, change) => {
    expect(() => importOrders([{ ...good, ...change }])).toThrow('Cannot import PT-1001');
  });
});
