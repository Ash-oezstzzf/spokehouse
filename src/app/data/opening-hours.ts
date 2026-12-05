import { OpeningHours, Weekday } from './models';

/** Mon closed · Tue–Fri 8:00–18:30 · Sat 9:00–16:00 · Sun closed (Europe/London). */
export const OPENING_HOURS: OpeningHours = {
  0: null,
  1: null,
  2: { open: '08:00', close: '18:30' },
  3: { open: '08:00', close: '18:30' },
  4: { open: '08:00', close: '18:30' },
  5: { open: '08:00', close: '18:30' },
  6: { open: '09:00', close: '16:00' },
};

/** Display order for hours tables: Monday first. */
export const WEEK_ORDER: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];
