/**
 * Timezone-correct date helpers built only on the platform Intl API.
 *
 * Conventions
 * - Instants are stored as UTC ISO strings (e.g. "2026-12-16T17:00:00.000Z").
 * - Calendar days are "date keys" in the form YYYY-MM-DD, interpreted in the
 *   owner's chosen IANA timezone (default America/Chicago).
 * - Weeks start on Monday, matching the approved Clubhouse design.
 */

export type DateKey = string; // YYYY-MM-DD

export const DEFAULT_TZ = 'America/Chicago';
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    dtfCache.set(tz, f);
  }
  return f;
}

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function zonedParts(instant: Date | number | string, tz: string): ZonedParts {
  const d = instant instanceof Date ? instant : new Date(instant);
  const out: Record<string, number> = {};
  for (const p of partsFormatter(tz).formatToParts(d)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out['year'] ?? 0,
    month: out['month'] ?? 1,
    day: out['day'] ?? 1,
    hour: out['hour'] === 24 ? 0 : (out['hour'] ?? 0),
    minute: out['minute'] ?? 0,
    second: out['second'] ?? 0,
  };
}

/** Offset (ms) of tz from UTC at the given instant. Positive east of UTC. */
export function tzOffsetMs(instant: number, tz: string): number {
  const p = zonedParts(instant, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = instant - (((instant % 1000) + 1000) % 1000);
  return asUtc - truncated;
}

/**
 * Convert a wall-clock time in tz to a UTC instant (ms).
 * Handles DST: nonexistent times (spring forward) roll forward,
 * ambiguous times (fall back) resolve to the earlier instant.
 */
export function zonedToUtc(key: DateKey, minutesOfDay: number, tz: string): number {
  const { y, m, d } = parseKey(key);
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0) + minutesOfDay * MINUTE;
  const off1 = tzOffsetMs(guess, tz);
  let result = guess - off1;
  const off2 = tzOffsetMs(result, tz);
  if (off2 !== off1) {
    const alt = guess - off2;
    // prefer the candidate that maps back to the requested wall time
    const back = zonedParts(alt, tz);
    const wanted = minutesOfDay % (24 * 60);
    if (back.hour * 60 + back.minute === wanted) result = alt;
    else result = Math.max(result, alt);
  }
  return result;
}

export function parseKey(key: DateKey): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) throw new Error(`Invalid date key: ${key}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function makeKey(y: number, m: number, d: number): DateKey {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${dt.getUTCFullYear().toString().padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function keyOf(instant: Date | number | string, tz: string): DateKey {
  const p = zonedParts(instant, tz);
  return makeKey(p.year, p.month, p.day);
}

export function minutesOfDayIn(instant: Date | number | string, tz: string): number {
  const p = zonedParts(instant, tz);
  return p.hour * 60 + p.minute;
}

export function todayKey(tz: string, now: Date = new Date()): DateKey {
  return keyOf(now, tz);
}

export function addDays(key: DateKey, n: number): DateKey {
  const { y, m, d } = parseKey(key);
  return makeKey(y, m, d + n);
}

export function addMonths(key: DateKey, n: number): DateKey {
  const { y, m, d } = parseKey(key);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return makeKey(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(d, lastDay));
}

/** 0 = Sunday … 6 = Saturday */
export function weekdayOf(key: DateKey): number {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function startOfWeek(key: DateKey): DateKey {
  const wd = weekdayOf(key);
  return addDays(key, -((wd + 6) % 7)); // Monday
}

export function startOfMonth(key: DateKey): DateKey {
  const { y, m } = parseKey(key);
  return makeKey(y, m, 1);
}

export function daysBetween(a: DateKey, b: DateKey): number {
  const pa = parseKey(a);
  const pb = parseKey(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / DAY);
}

export function weekDays(weekStart: DateKey): DateKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** 6x7 grid of keys covering the month containing key (Monday-first). */
export function monthGrid(key: DateKey): DateKey[] {
  const first = startOfWeek(startOfMonth(key));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

const WD_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function weekdayShort(key: DateKey): string {
  return WD_SHORT[weekdayOf(key)] ?? '';
}
export function weekdayLong(key: DateKey): string {
  return WD_LONG[weekdayOf(key)] ?? '';
}
export function dayNum(key: DateKey): number {
  return parseKey(key).d;
}
export function monthShort(key: DateKey): string {
  return MONTH_SHORT[parseKey(key).m - 1] ?? '';
}
export function monthLong(key: DateKey): string {
  return MONTH_LONG[parseKey(key).m - 1] ?? '';
}

/** "Dec 15 – Dec 21, 2026" / "Dec 29, 2026 – Jan 4, 2027" */
export function formatRange(a: DateKey, b: DateKey): string {
  const pa = parseKey(a);
  const pb = parseKey(b);
  if (pa.y === pb.y) return `${monthShort(a)} ${pa.d} – ${monthShort(b)} ${pb.d}, ${pb.y}`;
  return `${monthShort(a)} ${pa.d}, ${pa.y} – ${monthShort(b)} ${pb.d}, ${pb.y}`;
}

export function formatLongDate(key: DateKey): string {
  const p = parseKey(key);
  return `${weekdayLong(key)}, ${monthLong(key)} ${p.d}, ${p.y}`;
}

export function formatShortDate(key: DateKey): string {
  return `${weekdayShort(key)}, ${monthShort(key)} ${dayNum(key)}`;
}

/** minutes-of-day → "9:00" / "12:30" (12h, no suffix) */
export function formatClock(mins: number, withSuffix = false): string {
  const m = ((mins % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const base = `${h12}:${String(mm).padStart(2, '0')}`;
  return withSuffix ? `${base} ${h24 < 12 ? 'AM' : 'PM'}` : base;
}

export function formatHourLabel(h: number): string {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${h < 12 || h === 24 ? 'AM' : 'PM'}`;
}

export function formatTimeIn(iso: string, tz: string, withSuffix = true): string {
  return formatClock(minutesOfDayIn(iso, tz), withSuffix);
}

/** "HH:MM" from minutes (for <input type=time>) */
export function toTimeInput(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
export function fromTimeInput(v: string): number {
  const [h, m] = v.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function tzAbbrev(tz: string, at: Date = new Date()): string {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' })
      .formatToParts(at)
      .find((x) => x.type === 'timeZoneName');
    return p?.value ?? tz;
  } catch {
    return tz;
  }
}

export function listTimeZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  const zones = intl.supportedValuesOf ? intl.supportedValuesOf('timeZone') : [];
  const base = zones.length ? zones : ['America/Chicago', 'America/New_York', 'America/Denver', 'America/Los_Angeles', 'UTC'];
  return base.includes('UTC') ? base : [...base, 'UTC'];
}

export function snap(mins: number, step = 15): number {
  return Math.round(mins / step) * step;
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
