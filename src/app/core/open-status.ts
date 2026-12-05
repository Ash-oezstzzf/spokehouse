import { OpenStatus, OpeningHours, Weekday } from '../data/models';
import { fill } from './fill';
import { formatDay, formatTime } from './format';
import { londonNow, toMinutes } from './london-time';
import { SITE_CONTENT } from './site-content';

/** Minutes before closing at which the state becomes `closing-soon`. */
export const CLOSING_SOON_MINUTES = 30;

/** Pure: open/closed state for an instant, evaluated in Europe/London local time. */
export function getOpenStatus(date: Date, hours: OpeningHours): OpenStatus {
  const { weekday, minutes } = londonNow(date);
  const today = hours[weekday];

  if (today) {
    const open = toMinutes(today.open);
    const close = toMinutes(today.close);
    if (minutes >= open && minutes < close) {
      return {
        state: close - minutes <= CLOSING_SOON_MINUTES ? 'closing-soon' : 'open',
        until: today.close,
      };
    }
    if (minutes < open) {
      return {
        state: 'closed',
        nextOpenDay: weekday,
        nextOpenTime: today.open,
        isToday: true,
        isTomorrow: false,
      };
    }
  }

  for (let offset = 1; offset <= 7; offset++) {
    const day = ((weekday + offset) % 7) as Weekday;
    const period = hours[day];
    if (period) {
      return {
        state: 'closed',
        nextOpenDay: day,
        nextOpenTime: period.open,
        isToday: false,
        isTomorrow: offset === 1,
      };
    }
  }
  // Never opens (no hours configured).
  return { state: 'closed' };
}

/** Human-readable status line, e.g. "Open now · until 18:30" (plan §2.1). */
export function describeOpenStatus(status: OpenStatus): string {
  const s = SITE_CONTENT.status;
  switch (status.state) {
    case 'open':
      return fill(s.open, { time: formatTime(status.until ?? '') });
    case 'closing-soon':
      return fill(s.closingSoon, { time: formatTime(status.until ?? '') });
    case 'closed': {
      if (status.nextOpenDay === undefined || !status.nextOpenTime) {
        return SITE_CONTENT.hours.closed;
      }
      const day = status.isToday
        ? s.today
        : status.isTomorrow
          ? s.tomorrow
          : formatDay(status.nextOpenDay);
      return fill(s.closed, { day, time: formatTime(status.nextOpenTime) });
    }
  }
}
