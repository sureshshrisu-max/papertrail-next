import { describe, expect, it } from 'vitest';
import { buildDailyList, spareDays, type FollowUp } from '@/rules/dailyList';
import type { Order } from '@/rules/orders';
import { STEPS } from '@/rules/stages';
import { TODAY, makeOrder, sample, views } from './helpers';

function listFor(orders: Order[], followUps: Record<string, FollowUp> = {}, today = TODAY, size = 10) {
  const list = buildDailyList(views(orders, today), new Map(Object.entries(followUps)), today, size);
  return {
    ...list,
    picked: list.picks.map((p) => p.order.reference),
    left: list.skipped.map((s) => s.order.reference),
  };
}

const chased = (on: string): FollowUp => ({ on, actor: 'Ravi', note: 'Called the office' });

describe('the daily list', () => {
  it('ranks the sample orders', () => {
    const { picked, left } = listFor(sample());
    expect(picked).toEqual([
      'PT-1010', // issued and late: only needs sending
      'PT-1009', // 3 days late, 3 steps to go
      'PT-1001',
      'PT-1012',
      'PT-1002',
      'PT-1003',
      'PT-1007',
      'PT-1011', // on track for us, but the customer needs it on Thursday
      'PT-1004',
    ]);
    expect(left).toEqual(['PT-1008', 'PT-1006']);
  });

  it('puts the order with more left to do first when both are due the same day', () => {
    const due = { service: 'FINGERPRINT', receivedOn: '2027-01-07' } as const;
    const { picked } = listFor([
      makeOrder({ reference: 'NEARLY', stage: 'SUBMITTED', ...due }),
      makeOrder({ reference: 'BARELY', stage: 'RECEIVED', ...due }),
    ]);
    expect(picked).toEqual(['BARELY', 'NEARLY']);
  });

  it('uses the customer date only when it comes before ours', () => {
    const [sooner, later] = views([
      makeOrder({ reference: 'SOONER', neededBy: '2027-01-14' }),
      makeOrder({ reference: 'LATER', neededBy: '2027-03-01' }),
    ]);
    expect(spareDays(sooner, TODAY)).toBe(3 - 4);
    expect(spareDays(later, TODAY)).toBe(9 - 4);
  });

  it('picks 10 of 40 open orders, and never leaves out one with less time than a pick', () => {
    const received = ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-06', '2027-01-08'];
    const orders = Array.from({ length: 40 }, (_, i) =>
      makeOrder({
        reference: `PT-${100 + i}`,
        stage: STEPS[i % 2], // Received or Documents checked
        receivedOn: received[i % received.length],
      }),
    );
    const { picks, skipped } = listFor(orders);
    expect(picks).toHaveLength(10);
    expect(skipped).toHaveLength(30);
    const leastUrgentPick = Math.max(...picks.map((p) => spareDays(p.order, TODAY)));
    const mostUrgentSkip = Math.min(...skipped.map((s) => spareDays(s.order, TODAY)));
    expect(leastUrgentPick).toBeLessThanOrEqual(mostUrgentSkip);
  });
});

describe('orders that would waste a slot', () => {
  const lateAtOffice = makeOrder({ reference: 'OFFICE', stage: 'SUBMITTED', receivedOn: '2026-12-21' });

  it('rests an order for 2 working days after someone chases it', () => {
    const followUps = { OFFICE: chased('2027-01-08') }; // Friday
    expect(listFor([lateAtOffice], followUps, '2027-01-08').left).toEqual(['OFFICE']);
    expect(listFor([lateAtOffice], followUps, '2027-01-11').left).toEqual(['OFFICE']);
    expect(listFor([lateAtOffice], followUps, '2027-01-12').picked).toEqual(['OFFICE']);
  });

  it('gives the slot to the next order', () => {
    const other = makeOrder({ reference: 'OTHER' });
    expect(listFor([lateAtOffice, other], {}, TODAY, 1).picked).toEqual(['OFFICE']);
    expect(listFor([lateAtOffice, other], { OFFICE: chased(TODAY) }, TODAY, 1).picked).toEqual(['OTHER']);
  });

  it('leaves out an order at the issuing office until its time runs short', () => {
    const waiting = makeOrder({ reference: 'WAITING', stage: 'SUBMITTED' }); // due Fri 22 Jan, 2 steps to go
    expect(listFor([waiting], {}, '2027-01-19').left).toEqual(['WAITING']);
    expect(listFor([waiting], {}, '2027-01-20').picked).toEqual(['WAITING']);
  });

  it('gives two lookalikes one slot, until one of them moves', () => {
    const twins = sample().filter((o) => ['PT-1007', 'PT-1008'].includes(o.reference));
    expect(listFor(twins).picked).toEqual(['PT-1007']);
    twins[0].stage = 'DOCS_CHECKED';
    expect(listFor(twins).picked).toEqual(['PT-1008', 'PT-1007']);
  });
});
