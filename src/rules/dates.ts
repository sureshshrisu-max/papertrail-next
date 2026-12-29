/**
 * A calendar day written as "YYYY-MM-DD". Plain text compares and sorts correctly,
 * and has no time zone that could shift it to the day before.
 */
export type Day = string;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const toDate = (day: Day) => new Date(`${day}T00:00:00Z`);

export function isDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = toDate(text);
  // Comparing the round trip rejects days that do not exist, such as 2027-02-30.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function tomorrow(day: Day): Day {
  return new Date(toDate(day).getTime() + DAY_MS).toISOString().slice(0, 10);
}

/** Monday to Friday. The brief says to ignore public holidays. */
export function isWorkingDay(day: Day): boolean {
  const weekday = toDate(day).getUTCDay();
  return weekday >= 1 && weekday <= 5;
}

/** Counts forward from `day`. Day 1 is the first working day after it, never `day` itself. */
export function addWorkingDays(day: Day, count: number): Day {
  let result = day;
  let left = count;
  while (left > 0) {
    result = tomorrow(result);
    if (isWorkingDay(result)) left -= 1;
  }
  return result;
}

/** Working days after `from`, up to and including `to`. Negative when `to` is in the past. */
export function workingDaysBetween(from: Day, to: Day): number {
  if (to < from) return -workingDaysBetween(to, from);
  let count = 0;
  for (let day = from; day < to; ) {
    day = tomorrow(day);
    if (isWorkingDay(day)) count += 1;
  }
  return count;
}

/** "2027-01-07" becomes "Thu 7 Jan". */
export function formatDay(day: Day): string {
  const date = toDate(day);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}
