import { isDay, type Day } from './rules/dates';

/** The day the app treats as today. Change it here. Set it to null to follow the real calendar. */
const TODAY: Day | null = '2027-01-11';

/** How many orders the operations lead has time for in a day. */
export const DAILY_LIST_SIZE = 10;

export const DATABASE_FILE = process.env.PAPERTRAIL_DB ?? 'papertrail.db';

const TIME_ZONE = 'Asia/Kolkata';

/** PAPERTRAIL_TODAY overrides the date for one run, which is handy for looking a few days ahead. */
export function today(): Day {
  const day = process.env.PAPERTRAIL_TODAY ?? TODAY;
  if (day === null) return new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE });
  if (!isDay(day)) throw new Error(`"${day}" is not a date. Write today as YYYY-MM-DD.`);
  return day;
}

/** The app's day with the real time of day, so that history agrees with the dates on the pages. */
export function now(): string {
  const time = new Date().toLocaleTimeString('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${today()} ${time}`;
}
