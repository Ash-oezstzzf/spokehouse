import { addDaysIso, londonNow, toMinutes, weekdayOfIso } from './london-time';

describe('londonNow', () => {
  it('uses GMT in winter', () => {
    expect(londonNow(new Date('2026-12-08T10:15:00Z'))).toEqual({
      weekday: 2,
      minutes: 10 * 60 + 15,
      isoDate: '2026-12-08',
    });
  });

  it('uses BST in summer', () => {
    expect(londonNow(new Date('2026-07-07T10:15:00Z')).minutes).toBe(11 * 60 + 15);
  });

  it('rolls over to the next London day at local midnight in summer', () => {
    expect(londonNow(new Date('2026-07-07T23:30:00Z'))).toEqual({
      weekday: 3,
      minutes: 30,
      isoDate: '2026-07-08',
    });
  });

  it('reports midnight as minute 0', () => {
    expect(londonNow(new Date('2026-12-08T00:00:00Z')).minutes).toBe(0);
  });
});

describe('date helpers', () => {
  it('toMinutes parses HH:mm', () => {
    expect(toMinutes('08:00')).toBe(480);
    expect(toMinutes('18:30')).toBe(1110);
  });

  it('addDaysIso crosses month and year ends', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-12-05', 60)).toBe('2027-02-03');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('weekdayOfIso', () => {
    expect(weekdayOfIso('2026-12-08')).toBe(2);
    expect(weekdayOfIso('2026-12-13')).toBe(0);
  });
});
