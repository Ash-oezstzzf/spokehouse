import { SERVICES } from '../data/services';
import { BIKES } from '../data/bikes';
import { fill } from './fill';
import {
  formatDay,
  formatLongDate,
  formatPeriod,
  formatPrice,
  formatTime,
  formatWeight,
} from './format';

describe('formatPrice', () => {
  it('formats whole pounds with thousands separator', () => {
    expect(formatPrice(15)).toBe('£15');
    expect(formatPrice(1450)).toBe('£1,450');
  });

  it('prefixes "from"', () => {
    expect(formatPrice(95, true)).toBe('from £95');
  });

  it('every service and bike price matches the acceptance pattern', () => {
    const pattern = /^(from )?£\d{1,3}(,\d{3})?$/;
    for (const s of SERVICES) expect(formatPrice(s.pricePounds, s.priceFrom)).toMatch(pattern);
    for (const b of BIKES) expect(formatPrice(b.pricePounds)).toMatch(pattern);
  });
});

describe('time and date formatting', () => {
  it('formatTime drops the leading zero', () => {
    expect(formatTime('08:00')).toBe('8:00');
    expect(formatTime('18:30')).toBe('18:30');
    expect(formatTime('00:05')).toBe('0:05');
  });

  it('formatPeriod uses an en dash', () => {
    expect(formatPeriod({ open: '08:00', close: '18:30' })).toBe('8:00–18:30');
  });

  it('formatDay', () => {
    expect(formatDay(2)).toBe('Tuesday');
    expect(formatDay(0)).toBe('Sunday');
  });

  it('formatLongDate', () => {
    expect(formatLongDate('2026-12-15')).toBe('Tuesday 15 December 2026');
    expect(formatLongDate('2027-01-02')).toBe('Saturday 2 January 2027');
    expect(formatLongDate('nonsense')).toBe('nonsense');
  });

  it('formatWeight', () => {
    expect(formatWeight(15.8)).toBe('15.8 kg');
    expect(formatWeight(24.5)).toBe('24.5 kg');
  });
});

describe('fill', () => {
  it('replaces placeholders', () => {
    expect(fill('{count} available right now.', { count: 4 })).toBe('4 available right now.');
    expect(fill('{a} and {a}', { a: 'x' })).toBe('x and x');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(fill('Hi {name}', {})).toBe('Hi {name}');
  });
});
