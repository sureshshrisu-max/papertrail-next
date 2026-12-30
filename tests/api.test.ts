import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as getDailyList } from '@/app/api/daily-list/route';
import { GET as getOrders } from '@/app/api/orders/route';
import { GET as getOrder } from '@/app/api/orders/[reference]/route';
import { POST as postChange } from '@/app/api/orders/[reference]/changes/route';
import { POST as postStatus } from '@/app/api/status/route';
import { getDb, resetDatabaseForTests } from '@/db/client';

// These call the real route handlers, the way someone skipping the pages would.

beforeEach(() => {
  resetDatabaseForTests();
});

async function read(response: Response) {
  return { status: response.status, body: await response.json() };
}

const post = (body: unknown) =>
  new Request('http://test', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const context = (reference: string) => ({ params: Promise.resolve({ reference }) });

const change = async (reference: string, body: unknown) =>
  read(await postChange(post(body), context(reference)));
const order = async (reference: string) => read(await getOrder(new Request('http://test'), context(reference)));
const list = async (query = '') => {
  const { body } = await read(await getOrders(new Request(`http://test/api/orders${query}`)));
  return body.map((o: { reference: string }) => o.reference);
};
const status = async (reference: string, email: string) => read(await postStatus(post({ reference, email })));

const actor = 'Meera';

describe('changing an order', () => {
  it('moves it one step and records who, what and when', async () => {
    const { status, body } = await change('PT-1012', { type: 'ADVANCE', from: 'DOCS_CHECKED', actor });
    expect(status).toBe(200);
    expect(body.order).toMatchObject({ stage: 'SUBMITTED', stageSince: '2027-01-11' });
    expect(body.history).toHaveLength(1);
    expect(body.history[0]).toMatchObject({
      type: 'ADVANCE',
      fromStage: 'DOCS_CHECKED',
      toStage: 'SUBMITTED',
      actor,
      at: expect.stringMatching(/^2027-01-11 \d\d:\d\d$/),
    });
  });

  it('refuses the second of two people who press "next" together', async () => {
    const press = { type: 'ADVANCE', from: 'RECEIVED', actor };
    const results = await Promise.all([change('PT-1011', press), change('PT-1011', press)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const { body } = await order('PT-1011');
    expect(body.order.stage).toBe('DOCS_CHECKED');
    expect(body.history).toHaveLength(1);
  });

  it('keeps the hold reason in the history after the hold ends', async () => {
    await change('PT-1004', { type: 'RELEASE', from: 'ON_HOLD', actor });
    const { body } = await order('PT-1004');
    expect(body.order).toMatchObject({ stage: 'RECEIVED', heldFrom: null, holdReason: null });
    expect(body.history[0]).toMatchObject({ type: 'RELEASE', note: 'Passport scan unreadable' });
  });

  it.each([
    ['moving an order that is on hold', 'PT-1004', { type: 'ADVANCE', from: 'ON_HOLD', actor }, 409],
    ['moving a delivered order', 'PT-1005', { type: 'ADVANCE', from: 'DELIVERED', actor }, 409],
    ['holding a delivered order', 'PT-1005', { type: 'HOLD', from: 'DELIVERED', reason: 'x', actor }, 409],
    ['a hold with a blank reason', 'PT-1011', { type: 'HOLD', from: 'RECEIVED', reason: ' ', actor }, 400],
    ['a hold with no reason', 'PT-1011', { type: 'HOLD', from: 'RECEIVED', actor }, 400],
    ['a change with no name', 'PT-1011', { type: 'ADVANCE', from: 'RECEIVED', actor: ' ' }, 400],
    ['a change that does not say what it saw', 'PT-1011', { type: 'ADVANCE', actor }, 400],
    ['an unknown change', 'PT-1011', { type: 'DELETE', from: 'RECEIVED', actor }, 400],
    ['a body that is not JSON', 'PT-1011', 'next please', 400],
    ['an unknown order', 'PT-9999', { type: 'ADVANCE', from: 'RECEIVED', actor }, 404],
  ])('refuses %s and records nothing', async (_what, reference, body, expected) => {
    const before = await order(reference);
    const result = await change(reference, body);
    expect(result.status).toBe(expected);
    expect(result.body.error).toEqual(expect.any(String));
    expect(await order(reference)).toEqual(before);
  });

  it('is backed up by the database, which refuses a hold with nowhere to go back to', () => {
    const breakIt = () =>
      getDb().run(sql`update orders set stage = 'ON_HOLD', held_from = null where reference = 'PT-1011'`);
    expect(breakIt).toThrow();
  });
});

describe('the order list', () => {
  it('filters by stage, by status and by both', async () => {
    expect(await list()).toHaveLength(12);
    expect(await list('?stage=ON_HOLD')).toEqual(['PT-1009', 'PT-1004']);
    expect(await list('?status=LATE')).toEqual(['PT-1009', 'PT-1001', 'PT-1010', 'PT-1012']);
    expect(await list('?status=AT_RISK')).toEqual(['PT-1002', 'PT-1003', 'PT-1007', 'PT-1008']);
    expect(await list('?status=LATE_OR_AT_RISK')).toHaveLength(8);
    expect(await list('?stage=ON_HOLD&status=LATE')).toEqual(['PT-1009']);
  });
});

describe('the daily list', () => {
  const picked = async () => {
    const { body } = await read(await getDailyList());
    return body.picks.map((p: { order: { reference: string } }) => p.order.reference);
  };

  it('drops an order once someone has chased it', async () => {
    expect(await picked()).toContain('PT-1001');
    await change('PT-1001', { type: 'FOLLOW_UP', from: 'SUBMITTED', note: 'Emailed the office', actor });
    expect(await picked()).not.toContain('PT-1001');
  });

  it('forgets the follow-up when the order moves', async () => {
    await change('PT-1001', { type: 'FOLLOW_UP', from: 'SUBMITTED', note: 'Emailed the office', actor });
    expect(await picked()).not.toContain('PT-1001');
    // Still waiting on someone else, but for a new reason that nobody has chased yet.
    await change('PT-1001', { type: 'HOLD', from: 'SUBMITTED', reason: 'Office wants a new form', actor });
    expect(await picked()).toContain('PT-1001');
  });
});

describe('the customer page', () => {
  it('accepts the reference and email however they are typed', async () => {
    const { status: code, body } = await status(' pt-1003 ', 'MEI.TANAKA@example.com ');
    expect(code).toBe(200);
    expect(body).toMatchObject({ reference: 'PT-1003', headline: 'We have received your order' });
  });

  it('shows only the fields meant for customers', async () => {
    const { body } = await status('PT-1004', 'lucas.pereira@example.com');
    expect(Object.keys(body).sort()).toEqual([
      'explanation',
      'headline',
      'reference',
      'service',
      'steps',
      'timing',
    ]);
    expect(JSON.stringify(body)).not.toMatch(/unreadable|ON_HOLD|RECEIVED|PT-1008/);
  });

  it('gives a wrong email and an unknown order the same answer', async () => {
    const wrongEmail = await status('PT-1004', 'someone.else@example.com');
    const unknownOrder = await status('PT-9999', 'lucas.pereira@example.com');
    expect(wrongEmail.status).toBe(404);
    expect(wrongEmail).toEqual(unknownOrder);
  });

  it('gives a date only when we can stand by it', async () => {
    const timing = async (reference: string, email: string) => (await status(reference, email)).body.timing;
    expect(await timing('PT-1006', 'tom.becker@example.com')).toContain('Fri 15 Jan');
    expect(await timing('PT-1004', 'lucas.pereira@example.com')).not.toMatch(/\d/); // on hold
    expect(await timing('PT-1001', 'asha.menon@example.com')).toContain('sorry'); // late
    expect(await timing('PT-1005', 'sara.haddad@example.com')).toBeNull(); // delivered
  });
});
