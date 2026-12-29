import { describe, expect, it } from 'vitest';
import { addWorkingDays, formatDay, isDay, workingDaysBetween } from '@/rules/dates';
import { statusOf } from '@/rules/orders';
import { TODAY, makeOrder, sample, views } from './helpers';

describe('working days', () => {
  it('starts counting on the first working day after the given day', () => {
    expect(addWorkingDays('2027-01-07', 1)).toBe('2027-01-08'); // Thu to Fri
    expect(addWorkingDays('2027-01-08', 1)).toBe('2027-01-11'); // Fri to Mon
  });

  it('treats Friday, Saturday and Sunday as the same starting point', () => {
    for (const day of ['2027-01-08', '2027-01-09', '2027-01-10']) {
      expect(addWorkingDays(day, 3)).toBe('2027-01-13');
    }
  });

  it('counts between two days, and backwards for the past', () => {
    expect(workingDaysBetween('2027-01-11', '2027-01-11')).toBe(0);
    expect(workingDaysBetween('2027-01-08', '2027-01-12')).toBe(2);
    expect(workingDaysBetween('2027-01-12', '2027-01-08')).toBe(-2);
  });

  it('rejects days that do not exist', () => {
    expect(isDay('2027-02-28')).toBe(true);
    expect(isDay('2027-02-30')).toBe(false);
    expect(isDay('11/01/2027')).toBe(false);
  });

  it('writes a day for people', () => {
    expect(formatDay('2027-01-07')).toBe('Thu 7 Jan');
  });
});

describe('the sample orders on Monday 11 January 2027', () => {
  // Counted by hand on a calendar, not copied from the app.
  const expected = {
    'PT-1001': ['2027-01-07', 'LATE'],
    'PT-1002': ['2027-01-11', 'AT_RISK'],
    'PT-1003': ['2027-01-12', 'AT_RISK'],
    'PT-1004': ['2027-01-18', 'ON_TRACK'],
    'PT-1005': ['2026-12-30', 'DELIVERED'],
    'PT-1006': ['2027-01-15', 'ON_TRACK'],
    'PT-1007': ['2027-01-13', 'AT_RISK'],
    'PT-1008': ['2027-01-13', 'AT_RISK'],
    'PT-1009': ['2027-01-06', 'LATE'],
    'PT-1010': ['2027-01-08', 'LATE'],
    'PT-1011': ['2027-01-22', 'ON_TRACK'],
    'PT-1012': ['2027-01-08', 'LATE'],
  };

  it('have the right due date and status', () => {
    const actual = views(sample()).map((o) => [o.reference, [o.dueDate, o.status]]);
    expect(Object.fromEntries(actual)).toEqual(expected);
  });

  it('point out a customer who needs it before we would be late', () => {
    const sooner = views(sample()).filter((o) => o.neededSooner);
    expect(sooner.map((o) => o.reference)).toEqual(['PT-1007', 'PT-1008', 'PT-1011']);
  });

  it('point out orders that look entered twice', () => {
    const doubles = views(sample()).filter((o) => o.lookalikes.length > 0);
    expect(doubles.map((o) => [o.reference, o.lookalikes])).toEqual([
      ['PT-1007', ['PT-1008']],
      ['PT-1008', ['PT-1007']],
    ]);
  });
});

describe('late and at risk', () => {
  const order = makeOrder(); // due Fri 22 Jan

  it('changes on the right day', () => {
    expect(statusOf(order, '2027-01-19')).toBe('ON_TRACK');
    expect(statusOf(order, '2027-01-20')).toBe('AT_RISK'); // 2 working days before
    expect(statusOf(order, '2027-01-22')).toBe('AT_RISK'); // due today is not late yet
    expect(statusOf(order, '2027-01-23')).toBe('LATE');
  });

  it('looks across a weekend', () => {
    const dueMonday = makeOrder({ service: 'FINGERPRINT', receivedOn: '2027-01-06' });
    expect(statusOf(dueMonday, '2027-01-07')).toBe('AT_RISK');
    expect(statusOf(dueMonday, '2027-01-06')).toBe('ON_TRACK');
  });

  it('keeps the clock running on hold, and stops it on delivery', () => {
    const lateDay = '2027-02-01';
    expect(statusOf({ ...order, stage: 'ON_HOLD' }, lateDay)).toBe('LATE');
    expect(statusOf({ ...order, stage: 'DELIVERED' }, lateDay)).toBe('DELIVERED');
  });
});

it('uses the day the brief gives as today', async () => {
  const { today } = await import('@/config');
  expect(today()).toBe(TODAY);
});
