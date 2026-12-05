import { OPENING_HOURS } from '../data/opening-hours';
import { describeOpenStatus, getOpenStatus } from './open-status';

/** All instants are given in UTC so the tests do not depend on the machine's time zone. */
function line(iso: string): string {
  return describeOpenStatus(getOpenStatus(new Date(iso), OPENING_HOURS));
}

describe('getOpenStatus (Europe/London)', () => {
  // Winter (GMT = UTC). 2026-12-08 is a Tuesday.
  it('Tue 10:00 -> open until 18:30', () => {
    const status = getOpenStatus(new Date('2026-12-08T10:00:00Z'), OPENING_HOURS);
    expect(status).toEqual({ state: 'open', until: '18:30' });
    expect(line('2026-12-08T10:00:00Z')).toBe('Open now · until 18:30');
  });

  it('Tue 18:10 -> closing soon', () => {
    expect(line('2026-12-08T18:10:00Z')).toBe('Closing soon · at 18:30');
  });

  it('exactly 30 minutes before closing counts as closing soon, 31 does not', () => {
    expect(getOpenStatus(new Date('2026-12-08T18:00:00Z'), OPENING_HOURS).state).toBe(
      'closing-soon',
    );
    expect(getOpenStatus(new Date('2026-12-08T17:59:00Z'), OPENING_HOURS).state).toBe('open');
  });

  it('just before closing is still open, at closing time it is closed', () => {
    expect(getOpenStatus(new Date('2026-12-08T18:29:00Z'), OPENING_HOURS).state).toBe(
      'closing-soon',
    );
    expect(line('2026-12-08T18:30:00Z')).toBe('Closed · opens tomorrow at 8:00');
  });

  it('just before opening is closed (opens today), at opening time it is open', () => {
    expect(line('2026-12-08T07:59:00Z')).toBe('Closed · opens today at 8:00');
    expect(getOpenStatus(new Date('2026-12-08T08:00:00Z'), OPENING_HOURS).state).toBe('open');
  });

  it('Tue 07:00 -> opens today at 8:00', () => {
    const status = getOpenStatus(new Date('2026-12-08T07:00:00Z'), OPENING_HOURS);
    expect(status).toEqual({
      state: 'closed',
      nextOpenDay: 2,
      nextOpenTime: '08:00',
      isToday: true,
      isTomorrow: false,
    });
  });

  it('Sat 17:00 -> opens Tuesday at 8:00 (Sunday and Monday closed)', () => {
    expect(line('2026-12-12T17:00:00Z')).toBe('Closed · opens Tuesday at 8:00');
  });

  it('Saturday uses Saturday hours (9:00–16:00)', () => {
    expect(line('2026-12-12T08:30:00Z')).toBe('Closed · opens today at 9:00');
    expect(line('2026-12-12T12:00:00Z')).toBe('Open now · until 16:00');
    expect(line('2026-12-12T15:45:00Z')).toBe('Closing soon · at 16:00');
  });

  it('Sunday all day -> opens Tuesday', () => {
    expect(line('2026-12-13T12:00:00Z')).toBe('Closed · opens Tuesday at 8:00');
  });

  it('Mon 12:00 -> opens tomorrow at 8:00', () => {
    expect(line('2026-12-14T12:00:00Z')).toBe('Closed · opens tomorrow at 8:00');
  });

  it('Friday evening -> opens tomorrow (Saturday) at 9:00', () => {
    expect(line('2026-12-11T19:00:00Z')).toBe('Closed · opens tomorrow at 9:00');
  });

  // Summer (BST = UTC+1). 2026-07-07 is a Tuesday.
  it('summer Tuesday 09:30 UTC (10:30 BST) -> open', () => {
    expect(getOpenStatus(new Date('2026-07-07T09:30:00Z'), OPENING_HOURS).state).toBe('open');
  });

  it('summer Tuesday 07:30 UTC is 08:30 BST -> open (would be closed in GMT)', () => {
    expect(line('2026-07-07T07:30:00Z')).toBe('Open now · until 18:30');
  });

  it('summer Tuesday 17:45 UTC is 18:45 BST -> closed', () => {
    expect(line('2026-07-07T17:45:00Z')).toBe('Closed · opens tomorrow at 8:00');
  });

  it('summer Saturday 23:30 UTC is already Sunday 00:30 BST -> opens Tuesday', () => {
    expect(line('2026-07-11T23:30:00Z')).toBe('Closed · opens Tuesday at 8:00');
  });

  // Clocks go forward on Sun 29 March 2026 01:00 UTC.
  it('across the GMT -> BST change, 07:30 UTC on a Tuesday flips from closed to open', () => {
    expect(line('2026-03-24T07:30:00Z')).toBe('Closed · opens today at 8:00'); // GMT
    expect(line('2026-03-31T07:30:00Z')).toBe('Open now · until 18:30'); // BST
  });

  // Clocks go back on Sun 25 October 2026 01:00 UTC.
  it('across the BST -> GMT change, 18:00 UTC on a Tuesday flips from closed to closing soon', () => {
    expect(line('2026-10-20T18:00:00Z')).toBe('Closed · opens tomorrow at 8:00'); // 19:00 BST
    expect(line('2026-10-27T18:00:00Z')).toBe('Closing soon · at 18:30'); // 18:00 GMT
  });

  it('returns a plain closed state when there are no opening hours at all', () => {
    const none = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
    const status = getOpenStatus(new Date('2026-12-08T10:00:00Z'), none);
    expect(status).toEqual({ state: 'closed' });
    expect(describeOpenStatus(status)).toBe('Closed');
  });
});
