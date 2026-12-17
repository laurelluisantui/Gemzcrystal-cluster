import type { CalendarEvent, Category, Occurrence } from '@/data/types';
import {
  addDays,
  addMonths,
  daysBetween,
  keyOf,
  minutesOfDayIn,
  zonedToUtc,
  type DateKey,
} from './time';

export const CATEGORY_META: Record<Category, { label: string; emoji: string; color: string; ink: string }> = {
  service: { label: 'Service', emoji: '💅', color: '#E3DAFB', ink: '#3B2A7A' },
  collab: { label: 'Collab', emoji: '🤝', color: '#E7F7A0', ink: '#3E4A06' },
  content: { label: 'Content', emoji: '🎬', color: '#FFD9C2', ink: '#7A2E10' },
  trade: { label: 'Trade', emoji: '🔄', color: '#FBC0B2', ink: '#7A1F0B' },
  selfCare: { label: 'Self Care', emoji: '✨', color: '#F9C6DC', ink: '#7A1240' },
  custom: { label: 'Custom', emoji: '📅', color: '#FFF4E8', ink: '#4A3A2A' },
};

export function eventColor(e: Pick<CalendarEvent, 'category' | 'color'>): string {
  return e.color || CATEGORY_META[e.category].color;
}

/** Expand events (incl. recurring series) into occurrences that intersect [from, to). */
export function expandOccurrences(events: CalendarEvent[], from: number, to: number, tz: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (const ev of events) {
    const s = Date.parse(ev.start);
    const e = Date.parse(ev.end);
    if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
    const dur = Math.max(e - s, 0);
    if (!ev.recurrence) {
      if (s < to && e > from) out.push({ key: `${ev.id}::${ev.start}`, event: ev, start: s, end: e, isRecurring: false });
      continue;
    }
    const r = ev.recurrence;
    const baseKey = ev.allDay && ev.startDate ? ev.startDate : keyOf(s, tz);
    const baseMins = ev.allDay ? 0 : minutesOfDayIn(s, tz);
    const allDaySpan = ev.allDay && ev.startDate && ev.endDate ? daysBetween(ev.startDate, ev.endDate) + 1 : 1;
    const ex = new Set(ev.exdates ?? []);
    const interval = Math.max(1, Math.floor(r.interval || 1));
    let count = 0;
    for (let i = 0; i < 2000; i++) {
      const k: DateKey =
        r.freq === 'daily'
          ? addDays(baseKey, i * interval)
          : r.freq === 'weekly'
            ? addDays(baseKey, i * 7 * interval)
            : addMonths(baseKey, i * interval);
      if (r.until && k > r.until) break;
      if (r.count && count >= r.count) break;
      count++;
      const os = zonedToUtc(k, baseMins, tz);
      const oe = ev.allDay ? zonedToUtc(addDays(k, allDaySpan), 0, tz) : os + dur;
      if (os >= to) break;
      const iso = new Date(os).toISOString();
      if (ex.has(iso)) continue;
      if (oe > from) out.push({ key: `${ev.id}::${iso}`, event: ev, start: os, end: oe, isRecurring: true });
    }
  }
  return out.sort((a, b) => a.start - b.start || b.end - a.end);
}

export interface Positioned {
  occ: Occurrence;
  /** minutes from start of the rendered day (clamped to that day) */
  top: number;
  bottom: number;
  col: number;
  cols: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

/**
 * Lay out timed occurrences for one day into side-by-side columns.
 * Overlapping clusters share width; non-overlapping events take the full width.
 */
export function layoutDay(occs: Occurrence[], dayKey: DateKey, tz: string): Positioned[] {
  const dayStart = zonedToUtc(dayKey, 0, tz);
  const dayEnd = zonedToUtc(addDays(dayKey, 1), 0, tz);
  const segs = occs
    .filter((o) => !o.event.allDay && o.start < dayEnd && o.end > dayStart)
    .map((o) => {
      const s = Math.max(o.start, dayStart);
      const e = Math.min(o.end, dayEnd);
      return {
        occ: o,
        top: (s - dayStart) / 60000,
        bottom: Math.max((e - dayStart) / 60000, (s - dayStart) / 60000 + 15),
        continuesBefore: o.start < dayStart,
        continuesAfter: o.end > dayEnd,
      };
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom);

  const result: Positioned[] = [];
  let cluster: (typeof segs)[number][] = [];
  let clusterEnd = -1;
  const flush = () => {
    const colsEnd: number[] = [];
    const placed: Positioned[] = [];
    for (const s of cluster) {
      let col = colsEnd.findIndex((end) => end <= s.top);
      if (col === -1) {
        col = colsEnd.length;
        colsEnd.push(s.bottom);
      } else colsEnd[col] = s.bottom;
      placed.push({ ...s, col, cols: 0 });
    }
    for (const p of placed) p.cols = colsEnd.length;
    result.push(...placed);
    cluster = [];
    clusterEnd = -1;
  };
  for (const s of segs) {
    if (cluster.length && s.top >= clusterEnd) flush();
    cluster.push(s);
    clusterEnd = Math.max(clusterEnd, s.bottom);
  }
  if (cluster.length) flush();
  return result;
}

/** All-day occurrences touching a day */
export function allDayFor(occs: Occurrence[], dayKey: DateKey, tz: string): Occurrence[] {
  const dayStart = zonedToUtc(dayKey, 0, tz);
  const dayEnd = zonedToUtc(addDays(dayKey, 1), 0, tz);
  return occs.filter((o) => o.event.allDay && o.start < dayEnd && o.end > dayStart);
}

export function occurrencesOnDay(occs: Occurrence[], dayKey: DateKey, tz: string): Occurrence[] {
  const dayStart = zonedToUtc(dayKey, 0, tz);
  const dayEnd = zonedToUtc(addDays(dayKey, 1), 0, tz);
  return occs.filter((o) => o.start < dayEnd && o.end > dayStart);
}

/** Timed, non-cancelled events overlapping a proposed window (excluding one event id). */
export function findConflicts(
  events: CalendarEvent[],
  start: number,
  end: number,
  tz: string,
  excludeId?: string,
): Occurrence[] {
  if (!(end > start)) return [];
  return expandOccurrences(
    events.filter((e) => e.id !== excludeId && !e.allDay && e.status !== 'cancelled'),
    start,
    end,
    tz,
  ).filter((o) => o.start < end && o.end > start);
}

export function durationLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}
