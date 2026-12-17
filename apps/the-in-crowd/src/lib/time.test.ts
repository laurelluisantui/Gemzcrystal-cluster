import { addDays, addMonths, formatRange, keyOf, minutesOfDayIn, monthGrid, startOfWeek, weekdayOf, weekdayShort, zonedToUtc, daysBetween } from './time';

const CHI = 'America/Chicago';

describe('date keys & weekdays', () => {
  it('knows real weekdays', () => {
    expect(weekdayShort('2026-12-15')).toBe('Tue');
    expect(weekdayShort('2026-12-21')).toBe('Mon');
    expect(weekdayOf('2024-02-29')).toBe(4); // Thursday, leap day
  });
  it('starts weeks on Monday', () => {
    expect(startOfWeek('2026-12-17')).toBe('2026-12-14');
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14'); // Sunday belongs to the prior Monday week
    expect(startOfWeek('2026-12-14')).toBe('2026-12-14');
  });
  it('adds days across month/year boundaries', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(daysBetween('2026-12-28', '2027-01-04')).toBe(7);
  });
  it('clamps month addition to month end', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
  });
  it('builds a 6-week Monday-first month grid', () => {
    const g = monthGrid('2026-12-17');
    expect(g).toHaveLength(42);
    expect(g[0]).toBe('2026-11-30');
    expect(weekdayOf(g[0]!)).toBe(1);
  });
  it('formats ranges across years', () => {
    expect(formatRange('2026-12-14', '2026-12-20')).toBe('Dec 14 – Dec 20, 2026');
    expect(formatRange('2026-12-28', '2027-01-03')).toBe('Dec 28, 2026 – Jan 3, 2027');
  });
});

describe('timezone conversion', () => {
  it('converts Chicago wall time to UTC (CST, -6)', () => {
    expect(new Date(zonedToUtc('2026-12-16', 11 * 60, CHI)).toISOString()).toBe('2026-12-16T17:00:00.000Z');
  });
  it('converts during CDT (-5)', () => {
    expect(new Date(zonedToUtc('2026-07-04', 9 * 60, CHI)).toISOString()).toBe('2026-07-04T14:00:00.000Z');
  });
  it('round-trips through keyOf/minutesOfDayIn', () => {
    const t = zonedToUtc('2026-12-31', 23 * 60 + 30, CHI);
    expect(keyOf(t, CHI)).toBe('2026-12-31');
    expect(minutesOfDayIn(t, CHI)).toBe(23 * 60 + 30);
    expect(keyOf(t, 'UTC')).toBe('2027-01-01');
  });
  it('handles spring-forward gap (2:30 AM does not exist on 2026-03-08)', () => {
    const t = zonedToUtc('2026-03-08', 2 * 60 + 30, CHI);
    expect(keyOf(t, CHI)).toBe('2026-03-08');
    expect(minutesOfDayIn(t, CHI)).toBeGreaterThanOrEqual(3 * 60);
  });
  it('day length is 23h/25h on DST transitions', () => {
    const spring = zonedToUtc('2026-03-09', 0, CHI) - zonedToUtc('2026-03-08', 0, CHI);
    const fall = zonedToUtc('2026-11-02', 0, CHI) - zonedToUtc('2026-11-01', 0, CHI);
    expect(spring / 3_600_000).toBe(23);
    expect(fall / 3_600_000).toBe(25);
  });
});
