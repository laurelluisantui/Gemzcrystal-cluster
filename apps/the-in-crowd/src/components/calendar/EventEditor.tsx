import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, ImagePlus, Repeat, Trash2 } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import { CATEGORIES, type CalendarEvent, type Category, type EventStatus, type Recurrence } from '@/data/types';
import { CATEGORY_META, durationLabel, findConflicts } from '@/lib/calendar';
import {
  addDays,
  daysBetween,
  formatTimeIn,
  formatShortDate,
  fromTimeInput,
  keyOf,
  minutesOfDayIn,
  toTimeInput,
  todayKey,
  zonedToUtc,
  type DateKey,
} from '@/lib/time';
import { uid } from '@/lib/id';
import { Dialog, Field, readImageFile, useToast } from '@/components/ui/primitives';

interface Draft {
  id?: string;
  occurrenceStart?: string;
  isRecurringOccurrence?: boolean;
  title: string;
  category: Category;
  emoji: string;
  color: string;
  allDay: boolean;
  date: DateKey;
  endDate: DateKey;
  startMin: number;
  durationMin: number;
  provider: string;
  creatorId: string;
  location: string;
  cost: string;
  notes: string;
  status: EventStatus;
  bookingSource: 'internal' | 'external';
  bookingLink: string;
  confirmationReceived: boolean;
  reminders: number[];
  repeat: 'none' | 'daily' | 'weekly' | 'biweekly' | 'every3weeks' | 'monthly';
  until: string;
  images: CalendarEvent['images'];
  addContent: boolean;
}

export interface NewEventDefaults {
  category?: Category;
  date?: DateKey;
  startMin?: number;
  durationMin?: number;
  allDay?: boolean;
  title?: string;
  creatorId?: string;
}

interface EditorApi {
  openNew: (d?: NewEventDefaults) => void;
  openEdit: (eventId: string, occurrenceStartMs?: number) => void;
}
const EditorCtx = createContext<EditorApi>({ openNew: () => {}, openEdit: () => {} });
export const useEditor = () => useContext(EditorCtx);

const EMOJI_PICKS = ['💅', '👁️', '💇🏾‍♀️', '👑', '💄', '🧖🏾‍♀️', '✨', '🎬', '📸', '🤝', '🔄', '💖', '🍸', '🌸', '💬', '📅'];
const SWATCHES = ['', '#E3DAFB', '#E7F7A0', '#FFD9C2', '#FBC0B2', '#F9C6DC', '#FFF4E8', '#B9E4F2'];
const REMINDER_OPTS = [
  { v: 15, l: '15 min' },
  { v: 60, l: '1 hour' },
  { v: 1440, l: '1 day' },
];

function repeatToRule(r: Draft['repeat'], until: string): Recurrence | undefined {
  const u = until || undefined;
  switch (r) {
    case 'daily':
      return { freq: 'daily', interval: 1, until: u };
    case 'weekly':
      return { freq: 'weekly', interval: 1, until: u };
    case 'biweekly':
      return { freq: 'weekly', interval: 2, until: u };
    case 'every3weeks':
      return { freq: 'weekly', interval: 3, until: u };
    case 'monthly':
      return { freq: 'monthly', interval: 1, until: u };
    default:
      return undefined;
  }
}
function ruleToRepeat(r?: Recurrence): Draft['repeat'] {
  if (!r) return 'none';
  if (r.freq === 'daily') return 'daily';
  if (r.freq === 'monthly') return 'monthly';
  return r.interval === 2 ? 'biweekly' : r.interval === 3 ? 'every3weeks' : 'weekly';
}

export function EditorProvider({ children }: { children: ReactNode }) {
  const state = useClub();
  const tz = state.settings.timezone;
  const [draft, setDraft] = useState<Draft | null>(null);

  const openNew = useCallback(
    (d: NewEventDefaults = {}) => {
      const now = new Date();
      const date = d.date ?? todayKey(tz, now);
      const startMin = d.startMin ?? Math.min(Math.ceil((minutesOfDayIn(now, tz) + 1) / 60) * 60, 20 * 60);
      setDraft({
        title: d.title ?? '',
        category: d.category ?? 'service',
        emoji: CATEGORY_META[d.category ?? 'service'].emoji,
        color: '',
        allDay: d.allDay ?? false,
        date,
        endDate: date,
        startMin,
        durationMin: d.durationMin ?? 60,
        provider: '',
        creatorId: d.creatorId ?? '',
        location: '',
        cost: '',
        notes: '',
        status: 'confirmed',
        bookingSource: 'internal',
        bookingLink: '',
        confirmationReceived: false,
        reminders: [...state.settings.defaultReminders],
        repeat: 'none',
        until: '',
        images: [],
        addContent: d.category === 'content',
      });
    },
    [tz, state.settings.defaultReminders],
  );

  const openEdit = useCallback(
    (eventId: string, occurrenceStartMs?: number) => {
      const e = state.events.find((x) => x.id === eventId);
      if (!e) return;
      const s = Date.parse(e.start);
      const en = Date.parse(e.end);
      const occStart = occurrenceStartMs ?? s;
      setDraft({
        id: e.id,
        occurrenceStart: new Date(occStart).toISOString(),
        isRecurringOccurrence: !!e.recurrence,
        title: e.title,
        category: e.category,
        emoji: e.emoji ?? '',
        color: e.color ?? '',
        allDay: e.allDay,
        date: e.allDay && e.startDate ? e.startDate : keyOf(s, tz),
        endDate: e.allDay && e.endDate ? e.endDate : keyOf(s, tz),
        startMin: minutesOfDayIn(s, tz),
        durationMin: Math.max(15, Math.round((en - s) / 60000)),
        provider: e.provider ?? '',
        creatorId: e.creatorId ?? '',
        location: e.location ?? '',
        cost: e.cost != null ? String(e.cost) : '',
        notes: e.notes ?? '',
        status: e.status,
        bookingSource: e.bookingSource,
        bookingLink: e.bookingLink ?? '',
        confirmationReceived: !!e.confirmationReceived,
        reminders: e.reminders ?? [],
        repeat: ruleToRepeat(e.recurrence),
        until: e.recurrence?.until ?? '',
        images: e.images ?? [],
        addContent: false,
      });
    },
    [state.events, tz],
  );

  const api = useMemo(() => ({ openNew, openEdit }), [openNew, openEdit]);
  return (
    <EditorCtx.Provider value={api}>
      {children}
      <Dialog open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit appointment' : 'Add to your calendar'} wide>
        {draft && <EditorForm draft={draft} setDraft={setDraft} onDone={() => setDraft(null)} />}
      </Dialog>
    </EditorCtx.Provider>
  );
}

function EditorForm({ draft, setDraft, onDone }: { draft: Draft; setDraft: (d: Draft | null) => void; onDone: () => void }) {
  const store = useStore();
  const state = useClub();
  const toast = useToast();
  const tz = state.settings.timezone;
  const [error, setError] = useState<string | null>(null);
  const up = (p: Partial<Draft>) => setDraft({ ...draft, ...p });

  const window_ = useMemo(() => {
    if (draft.allDay) {
      const s = zonedToUtc(draft.date, 0, tz);
      const end = draft.endDate >= draft.date ? draft.endDate : draft.date;
      return { start: s, end: zonedToUtc(addDays(end, 1), 0, tz) };
    }
    const s = zonedToUtc(draft.date, draft.startMin, tz);
    return { start: s, end: s + draft.durationMin * 60000 };
  }, [draft.allDay, draft.date, draft.endDate, draft.startMin, draft.durationMin, tz]);

  const conflicts = useMemo(
    () => (draft.allDay || draft.status === 'cancelled' ? [] : findConflicts(state.events, window_.start, window_.end, tz, draft.id)),
    [state.events, window_, tz, draft.id, draft.allDay, draft.status],
  );

  const creators = [...state.creators].sort((a, b) => a.name.localeCompare(b.name));

  function save() {
    setError(null);
    const originalEvent = draft.id ? state.events.find((e) => e.id === draft.id) : undefined;
    // For a recurring series edited from one occurrence, keep the series anchor date
    // but apply the new time-of-day/duration (a whole-series edit).
    let start = window_.start;
    let end = window_.end;
    if (originalEvent?.recurrence && draft.occurrenceStart && !draft.allDay) {
      const anchorKey = keyOf(originalEvent.start, tz);
      const occKey = keyOf(draft.occurrenceStart, tz);
      const shiftDays = daysBetween(occKey, draft.date);
      const newAnchor = addDays(anchorKey, shiftDays);
      start = zonedToUtc(newAnchor, draft.startMin, tz);
      end = start + draft.durationMin * 60000;
    }
    const cost = draft.cost.trim() === '' ? undefined : Number(draft.cost);
    if (cost != null && (!Number.isFinite(cost) || cost < 0)) return setError('Cost must be a positive number.');
    if (draft.bookingLink && !/^https?:\/\//i.test(draft.bookingLink)) return setError('Booking link must start with https://');
    const payload = {
      title: draft.title.trim(),
      category: draft.category,
      emoji: draft.emoji || undefined,
      color: draft.color || undefined,
      allDay: draft.allDay,
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      startDate: draft.allDay ? draft.date : undefined,
      endDate: draft.allDay ? (draft.endDate >= draft.date ? draft.endDate : draft.date) : undefined,
      provider: draft.provider || undefined,
      creatorId: draft.creatorId || undefined,
      location: draft.location || undefined,
      cost,
      notes: draft.notes || undefined,
      status: draft.status,
      bookingSource: draft.bookingSource,
      bookingLink: draft.bookingLink || undefined,
      confirmationReceived: draft.bookingSource === 'external' ? draft.confirmationReceived : undefined,
      reminders: draft.reminders,
      recurrence: repeatToRule(draft.repeat, draft.until),
      images: draft.images,
    };
    try {
      if (draft.id) {
        store.updateEvent(draft.id, payload);
        toast('Appointment updated ✨');
      } else {
        const ev = store.addEvent({ ...payload, exdates: [] });
        if (draft.addContent) {
          store.addContent({ title: `${ev.title} content`, type: 'reel', eventId: ev.id, creatorId: ev.creatorId, due: draft.date, status: 'idea', approval: 'not_needed' });
        }
        toast(`Added “${ev.title}” 💖`);
      }
      if (draft.bookingSource === 'external' && draft.status === 'confirmed' && !draft.confirmationReceived)
        toast('External booking saved as tentative until you record a confirmation.', 'warn');
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    }
  }

  function remove(scope: 'series' | 'occurrence') {
    if (!draft.id) return;
    const snapshot = state.events.find((e) => e.id === draft.id);
    if (scope === 'occurrence' && draft.occurrenceStart) store.skipOccurrence(draft.id, draft.occurrenceStart);
    else store.deleteEvent(draft.id);
    toast(scope === 'occurrence' ? 'Occurrence removed' : 'Appointment deleted', 'info', snapshot && scope === 'series'
      ? { label: 'Undo', run: () => store.addEvent({ ...snapshot }) }
      : undefined);
    onDone();
  }

  async function onImages(files: FileList | null) {
    if (!files) return;
    const next = [...draft.images];
    for (const f of Array.from(files).slice(0, 6)) {
      try {
        next.push({ id: uid('img'), src: await readImageFile(f), alt: f.name.replace(/\.[^.]+$/, '') });
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Image rejected', 'error');
      }
    }
    up({ images: next });
  }

  const durOptions = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
  if (!durOptions.includes(draft.durationMin)) durOptions.push(draft.durationMin);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-4"
    >
      <fieldset>
        <legend className="label">Type</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={draft.category === c}
              onClick={() => up({ category: c, emoji: draft.emoji && draft.emoji !== CATEGORY_META[draft.category].emoji ? draft.emoji : CATEGORY_META[c].emoji })}
              className={`flex flex-col items-center gap-1 rounded-2xl p-2 text-xs font-semibold ring-1 transition ${
                draft.category === c ? 'bg-pink-hot text-white ring-pink-hot' : 'bg-white ring-black/10 hover:bg-blush'
              }`}
            >
              <span className="text-xl" aria-hidden="true">
                {CATEGORY_META[c].emoji}
              </span>
              {CATEGORY_META[c].label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Field label="Name" htmlFor="ev-title">
          <input id="ev-title" className="input" required autoFocus value={draft.title} onChange={(e) => up({ title: e.target.value })} placeholder="e.g. Lash fill with @nails.demo" />
        </Field>
        <Field label="Emoji" htmlFor="ev-emoji">
          <input id="ev-emoji" className="input w-24 text-center text-lg" value={draft.emoji} maxLength={8} onChange={(e) => up({ emoji: e.target.value })} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Quick emoji">
        {EMOJI_PICKS.map((em) => (
          <button type="button" key={em} className="h-9 w-9 rounded-lg text-lg hover:bg-blush" onClick={() => up({ emoji: em })} aria-label={`Use emoji ${em}`}>
            {em}
          </button>
        ))}
      </div>

      <div>
        <span className="label" id="color-lbl">
          Card color
        </span>
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-labelledby="color-lbl">
          {SWATCHES.map((c) => (
            <button
              type="button"
              role="radio"
              aria-checked={draft.color === c}
              key={c || 'default'}
              onClick={() => up({ color: c })}
              className={`h-8 w-8 rounded-full ring-2 ${draft.color === c ? 'ring-pink-hot' : 'ring-black/10'}`}
              style={{ background: c || CATEGORY_META[draft.category].color }}
              aria-label={c ? `Color ${c}` : 'Category default color'}
            />
          ))}
          <label className="flex items-center gap-2 text-xs font-semibold">
            Custom
            <input type="color" value={draft.color || '#F49AC2'} onChange={(e) => up({ color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent" />
          </label>
        </div>
      </div>

      <div className="rounded-2xl bg-white/70 p-3 ring-1 ring-black/5">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={draft.allDay} onChange={(e) => up({ allDay: e.target.checked })} className="h-4 w-4 accent-pink-hot" />
          All-day
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label={draft.allDay ? 'Starts' : 'Date'} htmlFor="ev-date">
            <input id="ev-date" type="date" className="input" required value={draft.date} onChange={(e) => e.target.value && up({ date: e.target.value, endDate: e.target.value > draft.endDate ? e.target.value : draft.endDate })} />
          </Field>
          {draft.allDay ? (
            <Field label="Ends" htmlFor="ev-end-date">
              <input id="ev-end-date" type="date" className="input" min={draft.date} value={draft.endDate} onChange={(e) => e.target.value && up({ endDate: e.target.value })} />
            </Field>
          ) : (
            <>
              <Field label="Start time" htmlFor="ev-start">
                <input id="ev-start" type="time" step={900} className="input" required value={toTimeInput(draft.startMin)} onChange={(e) => e.target.value && up({ startMin: fromTimeInput(e.target.value) })} />
              </Field>
              <Field label="Duration" htmlFor="ev-dur">
                <select id="ev-dur" className="input" value={draft.durationMin} onChange={(e) => up({ durationMin: Number(e.target.value) })}>
                  {durOptions.sort((a, b) => a - b).map((m) => (
                    <option key={m} value={m}>
                      {durationLabel(m)}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
        </div>
        <p className="mt-2 text-xs text-black/60">
          {draft.allDay
            ? `${formatShortDate(draft.date)}${draft.endDate > draft.date ? ` – ${formatShortDate(draft.endDate)}` : ''}`
            : `${formatShortDate(draft.date)} · ${formatTimeIn(new Date(window_.start).toISOString(), tz)} – ${formatTimeIn(new Date(window_.end).toISOString(), tz)}`}{' '}
          · {tz}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Repeat" htmlFor="ev-repeat">
            <select id="ev-repeat" className="input" value={draft.repeat} onChange={(e) => up({ repeat: e.target.value as Draft['repeat'] })}>
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Every 2 weeks</option>
              <option value="every3weeks">Every 3 weeks</option>
              <option value="monthly">Monthly</option>
            </select>
          </Field>
          {draft.repeat !== 'none' && (
            <Field label="Repeat until (optional)" htmlFor="ev-until">
              <input id="ev-until" type="date" className="input" min={draft.date} value={draft.until} onChange={(e) => up({ until: e.target.value })} />
            </Field>
          )}
        </div>
        {draft.isRecurringOccurrence && (
          <p className="mt-2 flex items-center gap-1 text-xs text-black/60">
            <Repeat size={14} aria-hidden="true" /> Changes apply to the whole maintenance series.
          </p>
        )}
      </div>

      {conflicts.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-2xl bg-lime/70 p-3 text-sm">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <strong>Heads up — this overlaps:</strong>{' '}
            {conflicts
              .slice(0, 3)
              .map((c) => `${c.event.title} (${formatTimeIn(new Date(c.start).toISOString(), tz)})`)
              .join(', ')}
            {conflicts.length > 3 ? ` +${conflicts.length - 3} more` : ''}. You can still save.
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Provider / with" htmlFor="ev-provider">
          <input id="ev-provider" className="input" value={draft.provider} onChange={(e) => up({ provider: e.target.value })} placeholder="@handle or studio" />
        </Field>
        <Field label="Linked creator (The Girls)" htmlFor="ev-creator">
          <select id="ev-creator" className="input" value={draft.creatorId} onChange={(e) => up({ creatorId: e.target.value })}>
            <option value="">— none —</option>
            {creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.instagram ? ` (@${c.instagram})` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Location" htmlFor="ev-loc">
          <input id="ev-loc" className="input" value={draft.location} onChange={(e) => up({ location: e.target.value })} placeholder="Studio, address or link" />
        </Field>
        <Field label="Cost (actual cash, USD)" htmlFor="ev-cost" hint="Trade value goes in Pretty Privileges — it isn't cash.">
          <input id="ev-cost" className="input" inputMode="decimal" value={draft.cost} onChange={(e) => up({ cost: e.target.value })} placeholder="0" />
        </Field>
      </div>

      <div className="rounded-2xl bg-white/70 p-3 ring-1 ring-black/5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Booked through" htmlFor="ev-src">
            <select id="ev-src" className="input" value={draft.bookingSource} onChange={(e) => up({ bookingSource: e.target.value as Draft['bookingSource'], status: e.target.value === 'external' && !draft.confirmationReceived ? 'tentative' : draft.status })}>
              <option value="internal">Planned here</option>
              <option value="external">External booking site / DM</option>
            </select>
          </Field>
          <Field label="Status" htmlFor="ev-status">
            <select id="ev-status" className="input" value={draft.status} onChange={(e) => up({ status: e.target.value as EventStatus })}>
              <option value="tentative">Tentative</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </Field>
        </div>
        {draft.bookingSource === 'external' && (
          <div className="mt-3 space-y-2">
            <Field label="Booking link" htmlFor="ev-link">
              <input id="ev-link" className="input" type="url" value={draft.bookingLink} onChange={(e) => up({ bookingLink: e.target.value })} placeholder="https://…" />
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-pink-hot" checked={draft.confirmationReceived} onChange={(e) => up({ confirmationReceived: e.target.checked })} />
              <span>I received a confirmation from the provider. (External bookings stay tentative until this is checked.)</span>
            </label>
          </div>
        )}
      </div>

      <fieldset>
        <legend className="label">Reminders</legend>
        <div className="flex flex-wrap gap-2">
          {REMINDER_OPTS.map((r) => {
            const on = draft.reminders.includes(r.v);
            return (
              <button
                type="button"
                key={r.v}
                aria-pressed={on}
                onClick={() => up({ reminders: on ? draft.reminders.filter((x) => x !== r.v) : [...draft.reminders, r.v] })}
                className={`chip px-3 py-1.5 ring-1 ${on ? 'bg-ink text-white ring-ink' : 'bg-white ring-black/10'}`}
              >
                {r.l} before
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field label="Notes" htmlFor="ev-notes">
        <textarea id="ev-notes" className="input min-h-[80px]" value={draft.notes} onChange={(e) => up({ notes: e.target.value })} placeholder="Prep notes, inspo, parking…" />
      </Field>

      <div>
        <span className="label">Reference images</span>
        <div className="flex flex-wrap gap-2">
          {draft.images.map((img) => (
            <div key={img.id} className="relative">
              <img src={img.src} alt={img.alt} className="h-20 w-20 rounded-xl object-cover ring-1 ring-black/10" />
              <button type="button" className="absolute -right-2 -top-2 rounded-full bg-ink p-1 text-white" aria-label={`Remove image ${img.alt}`} onClick={() => up({ images: draft.images.filter((x) => x.id !== img.id) })}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-pink text-xs font-semibold text-pink-hot hover:bg-blush">
            <ImagePlus size={20} aria-hidden="true" />
            Add
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" onChange={(e) => onImages(e.target.files)} />
          </label>
        </div>
      </div>

      {!draft.id && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-pink-hot" checked={draft.addContent} onChange={(e) => up({ addContent: e.target.checked })} />
          Also create a content opportunity for this appointment
        </label>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-coral/15 p-2 text-sm font-semibold text-coral">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 bg-cream-light px-5 py-3">
        <div className="flex gap-2">
          {draft.id && draft.isRecurringOccurrence && (
            <button type="button" className="btn-ghost text-coral" onClick={() => remove('occurrence')}>
              Skip this one
            </button>
          )}
          {draft.id && (
            <button type="button" className="btn-ghost text-coral" onClick={() => remove('series')}>
              <Trash2 size={16} aria-hidden="true" /> {draft.isRecurringOccurrence ? 'Delete series' : 'Delete'}
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-soft" onClick={onDone}>
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            {draft.id ? 'Save changes' : 'Add to calendar'}
          </button>
        </div>
      </div>
    </form>
  );
}
