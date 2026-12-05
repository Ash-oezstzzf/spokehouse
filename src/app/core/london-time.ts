import { Weekday } from '../data/models';

export const LONDON_TZ = 'Europe/London';

export interface LondonNow {
  /** 0 = Sunday */
  weekday: Weekday;
  /** minutes since local midnight, 0–1439 */
  minutes: number;
  /** local calendar date, 'YYYY-MM-DD' */
  isoDate: string;
}

const WEEKDAY_INDEX: Record<string, Weekday> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const londonFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: LONDON_TZ,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Wall-clock time in Europe/London for an instant. BST/GMT is handled by Intl,
 * so the result does not depend on the machine's own time zone.
 */
export function londonNow(date: Date = new Date()): LondonNow {
  const parts: Record<string, string> = {};
  for (const p of londonFormatter.formatToParts(date)) {
    parts[p.type] = p.value;
  }
  // Some engines print midnight as "24" even with h23; normalise.
  const hour = Number(parts['hour']) % 24;
  const minute = Number(parts['minute']);
  return {
    weekday: WEEKDAY_INDEX[parts['weekday']] ?? 0,
    minutes: hour * 60 + minute,
    isoDate: `${parts['year']}-${parts['month']}-${parts['day']}`,
  };
}

/** 'HH:mm' -> minutes since midnight. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Adds calendar days to a 'YYYY-MM-DD' date (pure calendar arithmetic, no time zone). */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Weekday of a 'YYYY-MM-DD' calendar date (0 = Sunday). */
export function weekdayOfIso(isoDate: string): Weekday {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
}
