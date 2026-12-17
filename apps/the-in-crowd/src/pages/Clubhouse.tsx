import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Filter, ListChecks, Play, Plus, X } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import { CATEGORIES, type Category } from '@/data/types';
import { CATEGORY_META, expandOccurrences } from '@/lib/calendar';
import { computeInsights } from '@/data/selectors';
import {
  addDays,
  addMonths,
  formatLongDate,
  formatRange,
  formatShortDate,
  formatTimeIn,
  keyOf,
  monthGrid,
  monthLong,
  parseKey,
  startOfMonth,
  startOfWeek,
  todayKey,
  tzAbbrev,
  weekDays,
  zonedToUtc,
  type DateKey,
} from '@/lib/time';
import { TimeGrid } from '@/components/calendar/TimeGrid';
import { AgendaView, MonthView } from '@/components/calendar/MonthAgenda';
import { StickerLayer, StickerTray } from '@/components/calendar/Stickers';
import { useEditor } from '@/components/calendar/EventEditor';
import { CollageBanner, CrownDoodle, EyePolaroid, HeelPolaroid } from '@/components/art/Brand';
import { QuickAddGrid } from '@/components/shell/AppShell';
import { useToast } from '@/components/ui/primitives';

export type View = 'day' | 'week' | 'month' | 'agenda';

function useIsPhone() {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(q).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(q);
    if (!mq) return;
    const fn = () => setM(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return !!m;
}

export default function Clubhouse({ initialView }: { initialView?: View }) {
  const state = useClub();
  const tz = state.settings.timezone;
  const isPhone = useIsPhone();
  const [view, setView] = useState<View>(() => initialView ?? (typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week'));
  const [cursor, setCursor] = useState<DateKey>(() => todayKey(tz));
  const [hidden, setHidden] = useState<Set<Category>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Phones never get the 7-column grid squeezed into illegibility.
  useEffect(() => {
    if (isPhone && (view === 'week' || view === 'month') && !initialView) setView('day');
  }, [isPhone]); // eslint-disable-line react-hooks/exhaustive-deps

  const range = useMemo(() => {
    if (view === 'day') return { days: [cursor], from: cursor, to: addDays(cursor, 1) };
    if (view === 'week') {
      const ws = startOfWeek(cursor);
      return { days: weekDays(ws), from: ws, to: addDays(ws, 7) };
    }
    if (view === 'agenda') {
      const days = Array.from({ length: 14 }, (_, i) => addDays(cursor, i));
      return { days, from: cursor, to: addDays(cursor, 14) };
    }
    const g = monthGrid(cursor);
    return { days: g, from: g[0]!, to: addDays(g[41]!, 1) };
  }, [view, cursor]);

  const occurrences = useMemo(
    () =>
      expandOccurrences(
        state.events.filter((e) => !hidden.has(e.category)),
        zonedToUtc(range.from, 0, tz),
        zonedToUtc(range.to, 0, tz),
        tz,
      ),
    [state.events, hidden, range, tz],
  );

  function step(dir: -1 | 1) {
    setCursor((c) => (view === 'day' ? addDays(c, dir) : view === 'week' ? addDays(c, 7 * dir) : view === 'agenda' ? addDays(c, 14 * dir) : addMonths(startOfMonth(c), dir)));
  }

  const title =
    view === 'day'
      ? formatLongDate(cursor)
      : view === 'week'
        ? formatRange(range.days[0], range.days[6])
        : view === 'agenda'
          ? formatRange(range.days[0], range.days[13])
          : `${monthLong(cursor)} ${parseKey(cursor).y}`;

  const weekStart = startOfWeek(cursor);
  const showStickers = view === 'week' || view === 'day';

  return (
    <div className="canvas-bg min-h-full">
      <div className="grid xl:grid-cols-[minmax(0,1fr)_316px]">
        <div className="xl:col-span-2">
          <div className="relative">
            <CollageBanner />
            <EyePolaroid className="absolute right-6 top-3 hidden h-24 w-32 rotate-6 xl:block" />
          </div>
        </div>

        {/* ---------------- main column ---------------- */}
        <section className="min-w-0 px-3 pb-4 md:px-5" aria-labelledby="clubhouse-title">
          <div className="-mt-4 rounded-3xl bg-[#FFF5F8]/95 p-3 shadow-card ring-1 ring-pink/30 md:-mt-6 md:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 id="clubhouse-title" className="font-display text-3xl leading-none md:text-[2.6rem]">
                  {initialView === 'agenda' ? 'Beauty Agenda' : 'The Clubhouse'}
                </h1>
                <p className="mt-1 text-sm text-black/70">Your beauty command center.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-2xl bg-white shadow-card ring-1 ring-black/5">
                  <button className="btn-icon" onClick={() => step(-1)} aria-label={`Previous ${view}`}>
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    className="flex min-h-[40px] items-center gap-2 px-1 text-sm font-semibold md:text-base"
                    onClick={() => {
                      const el = dateInput.current;
                      if (el && 'showPicker' in el) (el as HTMLInputElement & { showPicker: () => void }).showPicker();
                      else el?.focus();
                    }}
                    aria-label={`Showing ${title}. Choose a date`}
                  >
                    <span aria-live="polite">{title}</span>
                    <CalendarDays size={18} aria-hidden="true" />
                  </button>
                  <input
                    ref={dateInput}
                    type="date"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    value={cursor}
                    onChange={(e) => e.target.value && setCursor(e.target.value)}
                  />
                  <button className="btn-icon" onClick={() => step(1)} aria-label={`Next ${view}`}>
                    <ChevronRight size={20} />
                  </button>
                </div>
                <button className="btn-soft px-3" onClick={() => setCursor(todayKey(tz))}>
                  Today
                </button>
                <div className="flex rounded-2xl bg-white p-1 shadow-card ring-1 ring-black/5" role="tablist" aria-label="Calendar view">
                  {(isPhone ? (['day', 'agenda'] as View[]) : (['day', 'week', 'month', 'agenda'] as View[])).map((v) => (
                    <button
                      key={v}
                      role="tab"
                      aria-selected={view === v}
                      onClick={() => setView(v)}
                      className={`rounded-xl px-3 py-1.5 text-sm font-semibold capitalize md:px-4 ${view === v ? 'bg-pink-hot text-white' : 'text-ink hover:bg-blush'}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="btn-ghost px-2 text-xs" aria-expanded={showFilters} onClick={() => setShowFilters((x) => !x)}>
                <Filter size={16} aria-hidden="true" /> Filter{hidden.size ? ` (${CATEGORIES.length - hidden.size}/${CATEGORIES.length})` : ''}
              </button>
              <span className="chip bg-white text-black/70 ring-1 ring-black/10" title="Change in Settings">
                {tz.replace(/_/g, ' ')} · {tzAbbrev(tz)}
              </span>
              {state.mode === 'demo' && <span className="chip bg-lime text-ink">Demo data · fictional names &amp; dates</span>}
              <div className="ml-auto flex items-center gap-2">
                {showStickers && <StickerTray weekStart={weekStart} compact={isPhone} />}
                <button className="btn-soft xl:hidden" onClick={() => setRailOpen(true)} aria-label="Open quick add and The Lineup">
                  <ListChecks size={18} aria-hidden="true" />
                  <span className="hidden sm:inline">Lineup &amp; add</span>
                </button>
              </div>
            </div>
            {showFilters && (
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Show categories">
                {CATEGORIES.map((c) => {
                  const on = !hidden.has(c);
                  return (
                    <button
                      key={c}
                      aria-pressed={on}
                      onClick={() =>
                        setHidden((h) => {
                          const n = new Set(h);
                          if (n.has(c)) n.delete(c);
                          else n.add(c);
                          return n;
                        })
                      }
                      className={`chip px-3 py-1.5 ring-1 ${on ? 'ring-black/10' : 'bg-white/50 text-black/40 line-through ring-black/5'}`}
                      style={on ? { background: CATEGORY_META[c].color } : undefined}
                    >
                      <span aria-hidden="true">{CATEGORY_META[c].emoji}</span> {CATEGORY_META[c].label}
                    </button>
                  );
                })}
              </div>
            )}

            <div
              className={`relative mt-3 flex flex-col overflow-hidden rounded-2xl bg-[#FFF8FA] ring-1 ring-pink/20 ${
                view === 'month' ? 'min-h-[560px]' : view === 'agenda' ? 'h-[70vh] min-h-[420px]' : 'h-[64vh] min-h-[460px] lg:h-[calc(100dvh-25rem)] lg:min-h-[520px]'
              }`}
              onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
              onTouchEnd={(e) => {
                const t = touch.current;
                touch.current = null;
                if (!t || view !== 'day') return;
                const dx = e.changedTouches[0].clientX - t.x;
                const dy = e.changedTouches[0].clientY - t.y;
                if (Math.abs(dx) > 70 && Math.abs(dy) < 40) step(dx < 0 ? 1 : -1);
              }}
            >
              {view === 'month' ? (
                <MonthView
                  cursor={cursor}
                  occurrences={occurrences}
                  onPickDay={(d) => {
                    setCursor(d);
                    setView('day');
                  }}
                />
              ) : view === 'agenda' ? (
                <AgendaView days={range.days} occurrences={occurrences} />
              ) : (
                <TimeGrid
                  days={range.days}
                  occurrences={occurrences}
                  hourHeight={view === 'day' ? 64 : 52}
                  compactHeader={view === 'week'}
                  overlay={showStickers ? <StickerLayer weekStart={weekStart} /> : undefined}
                />
              )}
              {view === 'week' && <HeelPolaroid className="pointer-events-none absolute bottom-4 right-[33%] z-20 hidden h-36 w-28 rotate-[-6deg] 2xl:block" />}
            </div>
          </div>

          <BottomRow />
        </section>

        {/* ---------------- right rail (desktop) ---------------- */}
        <aside className="hidden space-y-4 px-3 pb-4 pr-5 xl:block" aria-label="Quick add and The Lineup">
          <div className="-mt-6 xl:mt-0" />
          <Rail />
        </aside>
      </div>

      {/* tablet/phone drawer */}
      {railOpen && (
        <div className="fixed inset-0 z-[70] xl:hidden" role="dialog" aria-modal="true" aria-label="Quick add and The Lineup">
          <button className="absolute inset-0 bg-black/50" aria-label="Close panel" onClick={() => setRailOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[92%] max-w-sm space-y-4 overflow-y-auto bg-blush p-4">
            <div className="flex justify-end">
              <button className="btn-icon" onClick={() => setRailOpen(false)} aria-label="Close panel">
                <X />
              </button>
            </div>
            <Rail onAction={() => setRailOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

function Rail({ onAction }: { onAction?: (() => void) | undefined }) {
  const { openNew } = useEditor();
  return (
    <>
      <div className="panel space-y-3 p-3">
        <button className="btn-primary w-full py-3 text-base" onClick={() => (onAction?.(), openNew())}>
          <Plus size={20} aria-hidden="true" /> Add to Your Calendar
        </button>
        <QuickAddGrid onPick={onAction} />
      </div>
      <LineupMini onAction={onAction} />
      <ClubVibes />
    </>
  );
}

function LineupMini({ onAction }: { onAction?: (() => void) | undefined }) {
  const state = useClub();
  const store = useStore();
  const { openNew } = useEditor();
  const [title, setTitle] = useState('');
  const tasks = [...state.tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? '9').localeCompare(b.due ?? '9')).slice(0, 7);
  return (
    <section className="panel p-4" aria-labelledby="lineup-mini">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="lineup-mini" className="font-display text-2xl">
          The Lineup
        </h2>
        <Link to="/lineup" className="text-sm font-semibold text-pink-hot hover:underline" onClick={onAction}>
          View all ›
        </Link>
      </div>
      <ul className="space-y-1.5">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center gap-2">
            <input
              id={`task-${t.id}`}
              type="checkbox"
              checked={t.done}
              onChange={() => store.updateTask(t.id, { done: !t.done })}
              className="h-5 w-5 shrink-0 cursor-pointer rounded accent-pink-hot"
            />
            <label htmlFor={`task-${t.id}`} className={`min-w-0 flex-1 cursor-pointer text-sm ${t.done ? 'text-black/40 line-through' : ''}`}>
              {t.title}
              {t.due && !t.done && <span className="ml-1 text-xs text-black/50">· {formatShortDate(t.due)}</span>}
            </label>
            <button
              className="btn-icon h-8 w-8 shrink-0"
              aria-label={`Schedule “${t.title}” on the calendar`}
              onClick={() => {
                onAction?.();
                openNew({ title: t.title, date: t.due, category: 'custom', creatorId: t.creatorId });
              }}
            >
              <CalendarDays size={16} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          store.addTask(title);
          setTitle('');
        }}
      >
        <label htmlFor="new-task" className="sr-only">
          New lineup task
        </label>
        <input id="new-task" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a next move…" />
        <button className="btn-ink px-3" aria-label="Add task">
          <Plus size={18} />
        </button>
      </form>
    </section>
  );
}

const VIBES_KEY = 'incrowd:vibes-url';
function ClubVibes() {
  const [url, setUrl] = useState(() => {
    try {
      return localStorage.getItem(VIBES_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [editing, setEditing] = useState(false);
  const toast = useToast();
  return (
    <section className="panel p-4" aria-labelledby="club-vibes">
      <h2 id="club-vibes" className="mb-3 font-display text-2xl">
        Club Vibes
      </h2>
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-14 shrink-0 rounded-full bg-ink ring-4 ring-ink/10" aria-hidden="true">
          <div className="absolute inset-[35%] rounded-full bg-pink" />
          <div className="absolute inset-[46%] rounded-full bg-ink" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Beauty Energy</div>
          <div className="text-xs text-black/60">{url ? 'Your playlist link' : 'Optional — add your playlist link'}</div>
          <div className="mt-1 flex h-3 items-end gap-[2px]" aria-hidden="true">
            {Array.from({ length: 28 }, (_, i) => (
              <span key={i} className="w-[3px] rounded-full bg-pink-hot/70" style={{ height: `${30 + ((i * 37) % 70)}%` }} />
            ))}
          </div>
        </div>
        {url ? (
          <a href={url} target="_blank" rel="noreferrer noopener" className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-card" aria-label="Open playlist in a new tab">
            <Play size={20} />
          </a>
        ) : null}
        <button className="btn-soft px-3 text-xs" onClick={() => setEditing((x) => !x)} aria-expanded={editing}>
          {url ? 'Change' : 'Add'}
        </button>
      </div>
      {editing && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = (new FormData(e.currentTarget).get('u') as string).trim();
            if (v && !/^https:\/\//.test(v)) return toast('Use an https:// link', 'error');
            try {
              localStorage.setItem(VIBES_KEY, v);
            } catch {
              /* ignore */
            }
            setUrl(v);
            setEditing(false);
          }}
        >
          <label htmlFor="vibes-url" className="sr-only">
            Playlist link
          </label>
          <input id="vibes-url" name="u" className="input" defaultValue={url} placeholder="https://open.spotify.com/…" />
          <button className="btn-ink px-3">Save</button>
        </form>
      )}
    </section>
  );
}

function BottomRow() {
  const state = useClub();
  const tz = state.settings.timezone;
  const ins = useMemo(() => computeInsights(state), [state]);
  const upcoming = useMemo(() => {
    const now = Date.now();
    return expandOccurrences(
      state.events.filter((e) => e.status !== 'cancelled' && !e.allDay),
      now,
      now + 21 * 86_400_000,
      tz,
    )
      .filter((o) => o.start >= now)
      .slice(0, 3);
  }, [state.events, tz]);
  const { openEdit } = useEditor();
  const glance = [
    { n: ins.weekCounts.total, l: 'Appointments', e: '📅' },
    { n: ins.weekCounts.collab, l: 'Collabs', e: '🤝' },
    { n: ins.weekCounts.trade, l: 'Trades', e: '🔄' },
    { n: ins.weekCounts.content, l: 'Content', e: '🎬' },
  ];
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr] 2xl:grid-cols-[1.3fr_1fr_0.9fr]">
      <section className="panel p-4" aria-labelledby="glance">
        <h2 id="glance" className="mb-3 flex items-center gap-2 text-lg font-bold">
          <span aria-hidden="true">✨</span> This Week at a Glance
        </h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {glance.map((g) => (
            <li key={g.l} className="rounded-2xl bg-white p-3 text-center shadow-card ring-1 ring-black/5">
              <div className="text-2xl font-extrabold">
                <span aria-hidden="true" className="mr-1 text-xl">
                  {g.e}
                </span>
                {g.n}
              </div>
              <div className="text-xs font-semibold text-black/60">{g.l}</div>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel p-4" aria-labelledby="coming-up">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="coming-up" className="text-lg font-bold">
            <span aria-hidden="true">✨</span> Coming Up
          </h2>
          <Link to="/agenda" className="text-sm font-semibold text-pink-hot hover:underline">
            View calendar ›
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-sm text-black/60">Nothing in the next three weeks yet.</p>
        ) : (
          <ul className="space-y-2">
            {upcoming.map((o) => (
              <li key={o.key}>
                <button className="flex w-full items-center gap-3 rounded-xl bg-white/80 p-2 text-left hover:bg-white" onClick={() => openEdit(o.event.id, o.start)}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg text-xl" style={{ background: CATEGORY_META[o.event.category].color }} aria-hidden="true">
                    {o.event.emoji || '📅'}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{o.event.title}</span>
                    <span className="block text-xs text-black/60">
                      {formatShortDate(keyOf(o.start, tz))} · {formatTimeIn(new Date(o.start).toISOString(), tz)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="relative hidden overflow-hidden rounded-3xl bg-ink p-5 text-white 2xl:block" aria-label="The In Crowd motto">
        <div className="zebra-bg absolute inset-0 opacity-20" aria-hidden="true" />
        <div className="relative">
          <div className="font-hand text-3xl -rotate-3 text-white">
            THE IN CROWD<span className="text-pink">.</span>
          </div>
          <p className="mt-3 text-sm text-white/85">
            Good taste. Good company.
            <br />
            Real connections.
          </p>
          <CrownDoodle className="absolute -right-2 -top-2 w-20" color="#DDF477" />
        </div>
      </section>
    </div>
  );
}
