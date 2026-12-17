import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { Repeat } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { Occurrence } from '@/data/types';
import { CATEGORY_META, allDayFor, eventColor, layoutDay, type Positioned } from '@/lib/calendar';
import { addDays, clamp, dayNum, formatClock, formatHourLabel, minutesOfDayIn, snap, todayKey, weekdayShort, zonedToUtc, type DateKey } from '@/lib/time';
import { useEditor } from './EventEditor';
import { useToast } from '@/components/ui/primitives';

interface DragState {
  occKey: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  dayDelta: number;
  minDelta: number;
  moved: boolean;
}

export function TimeGrid({
  days,
  occurrences,
  hourHeight = 56,
  compactHeader = false,
  overlay,
}: {
  days: DateKey[];
  occurrences: Occurrence[];
  hourHeight?: number;
  compactHeader?: boolean;
  overlay?: React.ReactNode;
}) {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const { openEdit, openNew } = useEditor();
  const tz = state.settings.timezone;
  const today = todayKey(tz);
  const scrollRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [nowMin, setNowMin] = useState(() => minutesOfDayIn(Date.now(), tz));

  useEffect(() => {
    const t = setInterval(() => setNowMin(minutesOfDayIn(Date.now(), tz)), 60_000);
    return () => clearInterval(t);
  }, [tz]);

  // Scroll to the club's day start (8 AM) on mount / when the range changes.
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = (state.settings.dayStartHour - 0.25) * hourHeight;
  }, [days[0], hourHeight, state.settings.dayStartHour]); // eslint-disable-line react-hooks/exhaustive-deps

  const laid = useMemo(() => days.map((d) => layoutDay(occurrences, d, tz)), [days, occurrences, tz]);
  const allDay = useMemo(() => days.map((d) => allDayFor(occurrences, d, tz)), [days, occurrences, tz]);
  const hasAllDay = allDay.some((x) => x.length);
  const pxPerMin = hourHeight / 60;

  function colWidth() {
    const el = colsRef.current;
    return el ? el.getBoundingClientRect().width / days.length : 100;
  }

  function commitMove(p: Positioned, dayIdx: number, dayDelta: number, minDelta: number) {
    const occ = p.occ;
    const targetDayIdx = clamp(dayIdx + dayDelta, 0, days.length - 1);
    const startMinOfDay = p.continuesBefore ? 0 : p.top;
    const newStartMin = clamp(startMinOfDay + minDelta, 0, 24 * 60 - 15);
    const newStart = zonedToUtc(days[targetDayIdx]!, newStartMin, tz);
    const delta = newStart - occ.start;
    if (!delta) return;
    store.moveEvent(occ.event.id, delta);
    toast(`Moved “${occ.event.title}”${occ.isRecurring ? ' (whole series)' : ''}`, 'info', {
      label: 'Undo',
      run: () => store.moveEvent(occ.event.id, -delta),
    });
  }

  function commitResize(p: Positioned, minDelta: number) {
    const occ = p.occ;
    const dur = occ.end - occ.start + minDelta * 60000;
    if (dur < 15 * 60000 || !minDelta) return;
    const prev = occ.end - occ.start;
    store.moveEvent(occ.event.id, 0, dur);
    toast(`Resized “${occ.event.title}”`, 'info', { label: 'Undo', run: () => store.moveEvent(occ.event.id, 0, prev) });
  }

  function onCardPointerDown(e: RPointerEvent, p: Positioned, mode: 'move' | 'resize') {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ occKey: p.occ.key, mode, startX: e.clientX, startY: e.clientY, dayDelta: 0, minDelta: 0, moved: false });
  }
  function onCardPointerMove(e: RPointerEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const moved = drag.moved || Math.abs(dx) > 5 || Math.abs(dy) > 5;
    const minDelta = snap(dy / pxPerMin, 15);
    const dayDelta = drag.mode === 'move' ? Math.round(dx / colWidth()) : 0;
    if (moved !== drag.moved || minDelta !== drag.minDelta || dayDelta !== drag.dayDelta) setDrag({ ...drag, moved, minDelta, dayDelta });
  }
  function onCardPointerUp(e: RPointerEvent, p: Positioned, dayIdx: number) {
    if (!drag) return;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    const d = drag;
    setDrag(null);
    if (!d.moved) {
      if (d.mode === 'move') openEdit(p.occ.event.id, p.occ.start);
      return;
    }
    if (d.mode === 'move') commitMove(p, dayIdx, d.dayDelta, d.minDelta);
    else commitResize(p, d.minDelta);
  }

  function onCardKey(e: KeyboardEvent, p: Positioned, dayIdx: number) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openEdit(p.occ.event.id, p.occ.start);
      return;
    }
    if (!e.altKey) return;
    const k = e.key;
    if (e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault();
      commitResize(p, k === 'ArrowUp' ? -15 : 15);
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault();
      commitMove(p, dayIdx, 0, k === 'ArrowUp' ? -15 : 15);
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      const target = dayIdx + (k === 'ArrowLeft' ? -1 : 1);
      if (target < 0 || target >= days.length) {
        // move across the visible range boundary by one day
        const delta = (k === 'ArrowLeft' ? -1 : 1) * 86_400_000;
        store.moveEvent(p.occ.event.id, delta);
        toast(`Moved “${p.occ.event.title}” one day`, 'info', { label: 'Undo', run: () => store.moveEvent(p.occ.event.id, -delta) });
      } else commitMove(p, dayIdx, k === 'ArrowLeft' ? -1 : 1, 0);
    }
  }

  function onColumnClick(e: React.MouseEvent<HTMLDivElement>, day: DateKey) {
    if (e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mins = clamp(snap((e.clientY - rect.top) / pxPerMin - 15, 15), 0, 23 * 60);
    openNew({ date: day, startMin: mins });
  }

  const gutter = 'w-12 md:w-16';
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* day headers */}
      <div className="flex border-b border-pink/30 pr-[var(--sbw,0px)]">
        <div className={`${gutter} shrink-0`} />
        <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
          {days.map((d) => {
            const isToday = d === today;
            return (
              <div key={d} className={`flex items-center justify-center py-2 ${compactHeader ? 'text-sm' : 'text-base'}`}>
                <span
                  className={`inline-flex items-baseline gap-1 rounded-full px-2.5 py-1 ${isToday ? 'bg-pink-hot font-bold text-white shadow-card' : 'text-ink'}`}
                  aria-current={isToday ? 'date' : undefined}
                >
                  <span className={isToday ? '' : 'text-black/70'}>{weekdayShort(d)}</span>
                  <span className="font-bold">{dayNum(d)}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {hasAllDay && (
        <div className="flex border-b border-pink/30 bg-white/40">
          <div className={`${gutter} shrink-0 py-1 pr-2 text-right text-[10px] font-semibold uppercase text-black/50`}>All day</div>
          <div className="grid flex-1 gap-px" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
            {allDay.map((list, i) => (
              <div key={days[i]} className="min-w-0 space-y-0.5 p-0.5">
                {list.map((o) => (
                  <button
                    key={o.key}
                    onClick={() => openEdit(o.event.id, o.start)}
                    className="block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold ring-1 ring-black/5"
                    style={{ background: eventColor(o.event) }}
                    aria-label={`All-day: ${o.event.title}`}
                  >
                    {o.event.emoji} {o.event.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div ref={scrollRef} className="scrollbar-thin relative min-h-0 flex-1 overflow-y-auto" data-testid="time-grid-scroll">
        <div className="relative flex" style={{ height: 24 * hourHeight }}>
          <div className={`${gutter} relative shrink-0`} aria-hidden="true">
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} className="absolute right-2 -translate-y-1/2 text-[11px] font-medium text-black/60 md:text-xs" style={{ top: h * hourHeight }}>
                {h === 0 ? '' : formatHourLabel(h)}
              </div>
            ))}
          </div>
          <div ref={colsRef} className="hour-line relative grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))`, ['--hour' as string]: `${hourHeight}px` }}>
            {days.map((day, dayIdx) => (
              <div
                key={day}
                className={`relative border-l border-pink/20 ${day === today ? 'bg-pink/5' : ''}`}
                onClick={(e) => onColumnClick(e, day)}
                data-day={day}
                aria-label={`${weekdayShort(day)} ${dayNum(day)} — click an empty slot to add`}
              >
                {laid[dayIdx].map((p) => {
                  const isDragging = drag?.occKey === p.occ.key && drag.moved;
                  const ev = p.occ.event;
                  const top = p.top * pxPerMin;
                  let height = (p.bottom - p.top) * pxPerMin;
                  let tx = 0;
                  let ty = 0;
                  if (isDragging && drag) {
                    if (drag.mode === 'move') {
                      ty = drag.minDelta * pxPerMin;
                      tx = drag.dayDelta * colWidth();
                    } else height = Math.max(15 * pxPerMin, height + drag.minDelta * pxPerMin);
                  }
                  const w = 100 / p.cols;
                  const meta = CATEGORY_META[ev.category];
                  const small = height < 44;
                  const startLabel = formatClock(p.continuesBefore ? 0 : p.top);
                  const endLabel = formatClock(p.bottom);
                  return (
                    <div
                      key={p.occ.key}
                      role="button"
                      tabIndex={0}
                      aria-roledescription="appointment"
                      aria-label={`${ev.title}, ${meta.label}, ${startLabel} to ${endLabel}${ev.status === 'tentative' ? ', tentative' : ''}${ev.status === 'cancelled' ? ', cancelled' : ''}${p.occ.isRecurring ? ', recurring' : ''}`}
                      aria-describedby="grid-kbd-help"
                      data-testid="event-card"
                      onPointerDown={(e) => onCardPointerDown(e, p, 'move')}
                      onPointerMove={onCardPointerMove}
                      onPointerUp={(e) => onCardPointerUp(e, p, dayIdx)}
                      onPointerCancel={() => setDrag(null)}
                      onKeyDown={(e) => onCardKey(e, p, dayIdx)}
                      className={`group absolute select-none overflow-hidden rounded-xl px-1.5 py-1 text-left shadow-card ring-1 transition-shadow focus-visible:z-30 md:px-2 ring-black/10 ${ev.status === 'cancelled' ? 'opacity-50 line-through' : ''} ${isDragging ? 'z-40 cursor-grabbing shadow-pop' : 'z-10 cursor-grab hover:shadow-pop'}`}
                      style={{
                        top,
                        height,
                        left: `calc(${p.col * w}% + 2px)`,
                        width: `calc(${w}% - 4px)`,
                        background: eventColor(ev),
                        color: meta.ink,
                        transform: `translate(${tx}px, ${ty}px)`,
                        touchAction: 'none',
                        outline: ev.status === 'tentative' ? '2px dashed rgba(23,23,23,.55)' : undefined,
                        outlineOffset: ev.status === 'tentative' ? '-3px' : undefined,
                      }}
                    >
                      <div className={`flex items-start gap-1 font-bold leading-tight text-ink ${small ? 'text-[11px]' : 'text-[12px] md:text-[13px]'}`}>
                        {ev.emoji && <span aria-hidden="true">{ev.emoji}</span>}
                        <span className="line-clamp-2 break-words">{ev.title}</span>
                        {p.occ.isRecurring && <Repeat size={11} className="ml-auto mt-0.5 shrink-0 opacity-60" aria-hidden="true" />}
                      </div>
                      {!small && (ev.provider || ev.notes) && <div className="truncate text-[11px] leading-tight text-ink/70">{ev.provider || ev.notes}</div>}
                      {!small && (
                        <div className="text-[11px] leading-tight text-ink/70">
                          {startLabel} – {endLabel}
                          {ev.status === 'tentative' && <span className="ml-1 font-semibold">· tentative</span>}
                        </div>
                      )}
                      <div
                        className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100"
                        onPointerDown={(e) => onCardPointerDown(e, p, 'resize')}
                        aria-hidden="true"
                      >
                        <div className="mx-auto mt-0.5 h-1 w-6 rounded-full bg-ink/40" />
                      </div>
                    </div>
                  );
                })}
                {day === today && (
                  <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-pink-hot" style={{ top: nowMin * pxPerMin }} aria-hidden="true">
                    <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-pink-hot" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      {overlay}
      <p id="grid-kbd-help" className="sr-only">
        Press Enter to edit. Alt plus Up or Down moves by 15 minutes. Alt plus Left or Right moves by a day. Alt plus Shift plus Up or Down changes the duration.
      </p>
    </div>
  );
}

export function nextDays(start: DateKey, n: number) {
  return Array.from({ length: n }, (_, i) => addDays(start, i));
}
