import { useClub } from '@/data/ClubProvider';
import type { Occurrence } from '@/data/types';
import { eventColor, occurrencesOnDay } from '@/lib/calendar';
import { dayNum, formatLongDate, formatTimeIn, monthGrid, parseKey, todayKey, type DateKey } from '@/lib/time';
import { useEditor } from './EventEditor';

const HEAD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function MonthView({ cursor, occurrences, onPickDay }: { cursor: DateKey; occurrences: Occurrence[]; onPickDay: (d: DateKey) => void }) {
  const state = useClub();
  const tz = state.settings.timezone;
  const { openEdit } = useEditor();
  const cells = monthGrid(cursor);
  const month = parseKey(cursor).m;
  const today = todayKey(tz);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-7 border-b border-pink/30 text-center text-xs font-semibold text-black/60">
        {HEAD.map((h) => (
          <div key={h} className="py-2">
            {h}
          </div>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7 grid-rows-6">
        {cells.map((d) => {
          const list = occurrencesOnDay(occurrences, d, tz);
          const inMonth = parseKey(d).m === month;
          return (
            <div key={d} className={`min-h-[84px] border-b border-l border-pink/20 p-1 ${inMonth ? '' : 'bg-white/30 text-black/40'}`}>
              <button
                onClick={() => onPickDay(d)}
                className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold hover:bg-pink/20 ${d === today ? 'bg-pink-hot text-white' : ''}`}
                aria-label={`Open ${formatLongDate(d)}, ${list.length} items`}
              >
                {dayNum(d)}
              </button>
              <div className="space-y-0.5">
                {list.slice(0, 3).map((o) => (
                  <button
                    key={o.key}
                    onClick={() => openEdit(o.event.id, o.start)}
                    className="block w-full truncate rounded-md px-1 py-0.5 text-left text-[11px] font-semibold"
                    style={{ background: eventColor(o.event) }}
                  >
                    {o.event.emoji} {o.event.title}
                  </button>
                ))}
                {list.length > 3 && (
                  <button className="text-[11px] font-semibold text-pink-hot" onClick={() => onPickDay(d)}>
                    +{list.length - 3} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AgendaView({ days, occurrences }: { days: DateKey[]; occurrences: Occurrence[] }) {
  const state = useClub();
  const tz = state.settings.timezone;
  const { openEdit, openNew } = useEditor();
  const today = todayKey(tz);
  return (
    <ol className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-3" aria-label="Agenda">
      {days.map((d) => {
        const list = occurrencesOnDay(occurrences, d, tz);
        return (
          <li key={d}>
            <h3 className={`mb-2 flex items-center gap-2 text-sm font-bold ${d === today ? 'text-pink-hot' : ''}`}>
              {formatLongDate(d)}
              {d === today && <span className="chip bg-pink-hot text-white">Today</span>}
            </h3>
            {list.length === 0 ? (
              <button className="w-full rounded-2xl border-2 border-dashed border-pink/40 p-3 text-left text-sm text-black/50 hover:bg-white/60" onClick={() => openNew({ date: d })}>
                Nothing booked — tap to add something pretty ✨
              </button>
            ) : (
              <ul className="space-y-2">
                {list.map((o) => (
                  <li key={o.key}>
                    <button
                      onClick={() => openEdit(o.event.id, o.start)}
                      className="flex w-full items-center gap-3 rounded-2xl p-3 text-left shadow-card ring-1 ring-black/5"
                      style={{ background: eventColor(o.event), outline: o.event.status === 'tentative' ? '2px dashed rgba(23,23,23,.5)' : undefined, outlineOffset: '-3px' }}
                    >
                      <span className="text-2xl" aria-hidden="true">
                        {o.event.emoji || '📅'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{o.event.title}</span>
                        <span className="block text-xs text-ink/70">
                          {o.event.allDay ? 'All day' : `${formatTimeIn(new Date(o.start).toISOString(), tz)} – ${formatTimeIn(new Date(o.end).toISOString(), tz)}`}
                          {o.event.provider ? ` · ${o.event.provider}` : ''}
                          {o.event.status === 'tentative' ? ' · tentative' : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
