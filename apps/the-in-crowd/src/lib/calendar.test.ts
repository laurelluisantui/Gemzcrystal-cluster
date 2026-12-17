import { expandOccurrences, findConflicts, layoutDay } from './calendar';
import { zonedToUtc, keyOf, minutesOfDayIn } from './time';
import type { CalendarEvent } from '@/data/types';

const TZ = 'America/Chicago';
function ev(id: string, day: string, s: number, e: number, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id,
    ownerId: 'o',
    title: id,
    category: 'service',
    allDay: false,
    start: new Date(zonedToUtc(day, s * 60, TZ)).toISOString(),
    end: new Date(zonedToUtc(day, e * 60, TZ)).toISOString(),
    status: 'confirmed',
    bookingSource: 'internal',
    reminders: [],
    images: [],
    createdAt: '',
    updatedAt: '',
    ...extra,
  };
}
const range = (a: string, b: string) => [zonedToUtc(a, 0, TZ), zonedToUtc(b, 0, TZ)] as const;

describe('layoutDay (overlap layout)', () => {
  it('gives non-overlapping events full width', () => {
    const [f, t] = range('2026-12-16', '2026-12-17');
    const occ = expandOccurrences([ev('a', '2026-12-16', 9, 10), ev('b', '2026-12-16', 10, 11)], f, t, TZ);
    const l = layoutDay(occ, '2026-12-16', TZ);
    expect(l.map((p) => p.cols)).toEqual([1, 1]);
  });
  it('splits overlapping clusters into columns', () => {
    const [f, t] = range('2026-12-16', '2026-12-17');
    const occ = expandOccurrences([ev('a', '2026-12-16', 9, 11), ev('b', '2026-12-16', 10, 12), ev('c', '2026-12-16', 11, 13), ev('d', '2026-12-16', 14, 15)], f, t, TZ);
    const l = layoutDay(occ, '2026-12-16', TZ);
    const byId = Object.fromEntries(l.map((p) => [p.occ.event.id, p]));
    expect(byId['a']!.cols).toBe(2);
    expect(byId['b']!.col).toBe(1);
    expect(byId['c']!.col).toBe(0); // reuses column freed by a
    expect(byId['d']!.cols).toBe(1);
  });
  it('splits events that cross midnight', () => {
    const e = { ...ev('late', '2026-12-16', 22, 23), end: new Date(zonedToUtc('2026-12-17', 60, TZ)).toISOString() };
    const [f, t] = range('2026-12-16', '2026-12-18');
    const occ = expandOccurrences([e], f, t, TZ);
    const d1 = layoutDay(occ, '2026-12-16', TZ)[0]!;
    const d2 = layoutDay(occ, '2026-12-17', TZ)[0]!;
    expect(d1.continuesAfter).toBe(true);
    expect(d1.bottom).toBe(24 * 60);
    expect(d2.continuesBefore).toBe(true);
    expect(d2.bottom).toBe(60);
  });
});

describe('recurrence', () => {
  it('expands every-2-weeks maintenance and keeps wall time across DST', () => {
    const e = ev('lash', '2026-10-19', 18, 19, { recurrence: { freq: 'weekly', interval: 2 } });
    const [f, t] = range('2026-10-01', '2026-12-01');
    const occ = expandOccurrences([e], f, t, TZ);
    expect(occ.map((o) => keyOf(o.start, TZ))).toEqual(['2026-10-19', '2026-11-02', '2026-11-16', '2026-11-30']);
    expect(occ.every((o) => minutesOfDayIn(o.start, TZ) === 18 * 60)).toBe(true);
  });
  it('honours until, count and exdates', () => {
    const base = ev('n', '2026-12-01', 9, 10, { recurrence: { freq: 'daily', interval: 1, until: '2026-12-05' } });
    const skip = new Date(zonedToUtc('2026-12-03', 9 * 60, TZ)).toISOString();
    const [f, t] = range('2026-11-01', '2027-01-01');
    expect(expandOccurrences([{ ...base, exdates: [skip] }], f, t, TZ)).toHaveLength(4);
    expect(expandOccurrences([{ ...base, recurrence: { freq: 'monthly', interval: 1, count: 2 } }], f, zonedToUtc('2027-06-01', 0, TZ), TZ)).toHaveLength(2);
  });
});

describe('conflicts', () => {
  it('detects overlaps, ignores cancelled, all-day and self', () => {
    const events = [ev('a', '2026-12-16', 9, 10), ev('b', '2026-12-16', 9.5, 11, { status: 'cancelled' }), ev('c', '2026-12-16', 10, 11)];
    const s = zonedToUtc('2026-12-16', 9 * 60 + 30, TZ);
    const hits = findConflicts(events, s, s + 3600_000, TZ);
    expect(hits.map((h) => h.event.id).sort()).toEqual(['a', 'c']);
    expect(findConflicts(events, s, s + 3600_000, TZ, 'a').map((h) => h.event.id)).toEqual(['c']);
    // touching edges are not conflicts
    const t10 = zonedToUtc('2026-12-16', 11 * 60, TZ);
    expect(findConflicts(events, t10, t10 + 3600_000, TZ)).toHaveLength(0);
  });
});
