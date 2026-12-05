import { OpeningPeriod, Weekday } from '../data/models';

const gbp = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** 1450 -> '£1,450'; (95, true) -> 'from £95'. */
export function formatPrice(pounds: number, from = false): string {
  const price = gbp.format(pounds);
  return from ? `from ${price}` : price;
}

/** '08:00' -> '8:00'; '18:30' -> '18:30' (24-hour, no leading zero). */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':');
  if (h === undefined || m === undefined) return hhmm;
  return `${Number(h)}:${m}`;
}

/** Opening period -> '8:00–18:30' (en dash). */
export function formatPeriod(period: OpeningPeriod): string {
  return `${formatTime(period.open)}–${formatTime(period.close)}`;
}

export const DAY_NAMES: Record<Weekday, string> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

/** 2 -> 'Tuesday'. */
export function formatDay(weekday: Weekday): string {
  return DAY_NAMES[weekday];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** '2026-12-15' -> 'Tuesday 15 December 2026' (calendar date, no time zone shift). */
export function formatLongDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
  return `${DAY_NAMES[weekday]} ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

/** 15.8 -> '15.8 kg'. */
export function formatWeight(kg: number): string {
  return `${kg.toLocaleString('en-GB', { maximumFractionDigits: 1 })} kg`;
}
