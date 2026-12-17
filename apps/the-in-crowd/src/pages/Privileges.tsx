import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Info } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { Deliverable, Trade, TradeStatus } from '@/data/types';
import { tradeBalance } from '@/data/selectors';
import { Avatar, Dialog, EmptyState, Field, PageHeader, money, useToast } from '@/components/ui/primitives';
import { formatShortDate } from '@/lib/time';
import { uid } from '@/lib/id';

const STATUS: TradeStatus[] = ['proposed', 'agreed', 'in_progress', 'completed', 'cancelled'];
const STATUS_STYLE: Record<TradeStatus, string> = {
  proposed: 'bg-lilac-soft',
  agreed: 'bg-lime-soft',
  in_progress: 'bg-peach',
  completed: 'bg-lime',
  cancelled: 'bg-black/10 text-black/50',
};

export default function Privileges() {
  const state = useClub();
  const [editing, setEditing] = useState<Trade | 'new' | null>(null);
  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader
        title="Pretty Privileges"
        subtitle="Service exchanges — terms, values and who still owes what."
        actions={
          <button className="btn-primary" onClick={() => setEditing('new')} disabled={!state.creators.length}>
            <Plus size={18} aria-hidden="true" /> New trade
          </button>
        }
      />
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-white/70 p-3 text-sm ring-1 ring-black/5">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        Estimated trade values are for fairness only. They are <strong>not cash revenue</strong> and never create financial transactions. Only an agreed cash difference is real money.
      </p>
      {state.trades.length === 0 ? (
        <EmptyState title="No trades yet" body={state.creators.length ? 'Propose your first service exchange.' : 'Save a creator in The Girls first.'} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {state.trades.map((t) => {
            const c = state.creators.find((x) => x.id === t.creatorId);
            const b = tradeBalance(t);
            return (
              <li key={t.id} className="card p-4">
                <div className="flex items-center gap-3">
                  {c && <Avatar name={c.name} color={c.avatarColor} size={40} />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{c?.name ?? 'Unknown'}</div>
                    <span className={`chip ${STATUS_STYLE[t.status]}`}>{t.status.replace('_', ' ')}</span>
                  </div>
                  <button className="btn-soft" onClick={() => setEditing(t)}>
                    Open
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-lilac-soft p-2">
                    <div className="text-xs font-semibold text-black/60">I provide</div>
                    <div className="font-bold">{t.iProvide}</div>
                    <div className="text-xs">est. {money(t.iProvideValue)}</div>
                  </div>
                  <div className="rounded-xl bg-lime-soft p-2">
                    <div className="text-xs font-semibold text-black/60">I receive</div>
                    <div className="font-bold">{t.iReceive}</div>
                    <div className="text-xs">est. {money(t.iReceiveValue)}</div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-black/70">
                  {t.cashPaidBy === 'none' || !t.cashDifference ? 'Even trade — no cash' : t.cashPaidBy === 'me' ? `I pay ${money(t.cashDifference)} cash difference` : `They pay ${money(t.cashDifference)} cash difference`}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className={`chip ${t.myFulfilled ? 'bg-lime' : 'bg-white ring-1 ring-black/10'}`}>Me: {t.myFulfilled ? 'done ✓' : `${b.openMine} open`}</span>
                  <span className={`chip ${t.theirFulfilled ? 'bg-lime' : 'bg-white ring-1 ring-black/10'}`}>Them: {t.theirFulfilled ? 'done ✓' : `${b.openTheirs} open`}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'New trade' : 'Trade details'} wide>
        {editing && <TradeForm trade={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Dialog>
    </div>
  );
}

function TradeForm({ trade, onDone }: { trade?: Trade; onDone: () => void }) {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const [t, setT] = useState<Omit<Trade, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>(
    trade ?? {
      creatorId: state.creators[0]?.id ?? '',
      iProvide: '',
      iProvideValue: 0,
      iReceive: '',
      iReceiveValue: 0,
      cashDifference: 0,
      cashPaidBy: 'none',
      proposedDates: [],
      status: 'proposed',
      deliverables: [],
      myFulfilled: false,
      theirFulfilled: false,
    },
  );
  const up = (p: Partial<Trade>) => setT({ ...t, ...p });
  const diff = t.iReceiveValue - t.iProvideValue;
  const [newDel, setNewDel] = useState<{ title: string; owedBy: Deliverable['owedBy']; due: string }>({ title: '', owedBy: 'me', due: '' });
  const [newDate, setNewDate] = useState('');

  function save() {
    if (!t.creatorId || !t.iProvide.trim() || !t.iReceive.trim()) return toast('Pick a creator and describe both services', 'error');
    if ([t.iProvideValue, t.iReceiveValue, t.cashDifference].some((n) => !Number.isFinite(n) || n < 0)) return toast('Values must be zero or positive', 'error');
    const clean = { ...t, cashDifference: t.cashPaidBy === 'none' ? 0 : t.cashDifference };
    if (trade) store.updateTrade(trade.id, clean);
    else store.addTrade(clean);
    toast('Trade saved 🔄');
    onDone();
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="With" htmlFor="tr-c">
          <select id="tr-c" className="input" value={t.creatorId} onChange={(e) => up({ creatorId: e.target.value })}>
            {state.creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" htmlFor="tr-s">
          <select id="tr-s" className="input" value={t.status} onChange={(e) => up({ status: e.target.value as TradeStatus })}>
            {STATUS.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Service I provide" htmlFor="tr-p">
          <input id="tr-p" className="input" value={t.iProvide} onChange={(e) => up({ iProvide: e.target.value })} placeholder="Volume lash set" />
        </Field>
        <Field label="Est. retail value (USD)" htmlFor="tr-pv">
          <input id="tr-pv" className="input" type="number" min={0} value={t.iProvideValue} onChange={(e) => up({ iProvideValue: Number(e.target.value) })} />
        </Field>
        <Field label="Service I receive" htmlFor="tr-r">
          <input id="tr-r" className="input" value={t.iReceive} onChange={(e) => up({ iReceive: e.target.value })} placeholder="Silk press" />
        </Field>
        <Field label="Est. retail value (USD)" htmlFor="tr-rv">
          <input id="tr-rv" className="input" type="number" min={0} value={t.iReceiveValue} onChange={(e) => up({ iReceiveValue: Number(e.target.value) })} />
        </Field>
      </div>
      <p className="rounded-xl bg-white/70 p-2 text-sm">
        Value gap: {diff === 0 ? 'even' : diff > 0 ? `you receive ${money(diff)} more` : `you give ${money(-diff)} more`} (estimates only).
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Agreed cash difference paid by" htmlFor="tr-cp">
          <select id="tr-cp" className="input" value={t.cashPaidBy} onChange={(e) => up({ cashPaidBy: e.target.value as Trade['cashPaidBy'] })}>
            <option value="none">No cash</option>
            <option value="me">Me</option>
            <option value="them">Them</option>
          </select>
        </Field>
        {t.cashPaidBy !== 'none' && (
          <Field label="Cash amount (USD)" htmlFor="tr-cd">
            <input id="tr-cd" className="input" type="number" min={0} value={t.cashDifference} onChange={(e) => up({ cashDifference: Number(e.target.value) })} />
          </Field>
        )}
        <Field label="Content requirements" htmlFor="tr-cr">
          <input id="tr-cr" className="input" value={t.contentRequirements ?? ''} onChange={(e) => up({ contentRequirements: e.target.value })} />
        </Field>
        <Field label="Recurring?" htmlFor="tr-rec">
          <input id="tr-rec" className="input" value={t.recurring ?? ''} onChange={(e) => up({ recurring: e.target.value })} placeholder="e.g. monthly fill ↔ monthly nails" />
        </Field>
      </div>

      <div>
        <span className="label">Proposed dates</span>
        <div className="flex flex-wrap items-center gap-2">
          {t.proposedDates.map((d) => (
            <span key={d} className="chip bg-blush">
              {formatShortDate(d)}
              <button type="button" aria-label={`Remove ${d}`} onClick={() => up({ proposedDates: t.proposedDates.filter((x) => x !== d) })}>
                ×
              </button>
            </span>
          ))}
          <label className="sr-only" htmlFor="tr-nd">
            Add proposed date
          </label>
          <input id="tr-nd" type="date" className="input w-auto" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          <button type="button" className="btn-soft" onClick={() => newDate && !t.proposedDates.includes(newDate) && (up({ proposedDates: [...t.proposedDates, newDate].sort() }), setNewDate(''))}>
            Add date
          </button>
        </div>
      </div>

      <div>
        <span className="label">Deliverables & fulfillment</span>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-xl bg-white p-2 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-pink-hot" checked={t.myFulfilled} onChange={(e) => up({ myFulfilled: e.target.checked })} /> I delivered my service
          </label>
          <label className="flex items-center gap-2 rounded-xl bg-white p-2 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-pink-hot" checked={t.theirFulfilled} onChange={(e) => up({ theirFulfilled: e.target.checked })} /> They delivered their service
          </label>
        </div>
        <ul className="mt-2 space-y-1">
          {t.deliverables.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-xl bg-white p-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-pink-hot"
                checked={d.done}
                aria-label={`${d.title} done`}
                onChange={(e) => up({ deliverables: t.deliverables.map((x) => (x.id === d.id ? { ...x, done: e.target.checked } : x)) })}
              />
              <span className={`flex-1 ${d.done ? 'line-through text-black/40' : ''}`}>{d.title}</span>
              <span className="chip bg-blush">{d.owedBy === 'me' ? 'I owe' : 'They owe'}</span>
              {d.due && <span className="text-xs text-black/60">{formatShortDate(d.due)}</span>}
              <button type="button" className="btn-icon h-8 w-8" aria-label={`Remove ${d.title}`} onClick={() => up({ deliverables: t.deliverables.filter((x) => x.id !== d.id) })}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
          <label className="sr-only" htmlFor="del-t">
            Deliverable
          </label>
          <input id="del-t" className="input" placeholder="e.g. Tag both pages in a reel" value={newDel.title} onChange={(e) => setNewDel({ ...newDel, title: e.target.value })} />
          <label className="sr-only" htmlFor="del-o">
            Owed by
          </label>
          <select id="del-o" className="input" value={newDel.owedBy} onChange={(e) => setNewDel({ ...newDel, owedBy: e.target.value as Deliverable['owedBy'] })}>
            <option value="me">I owe</option>
            <option value="them">They owe</option>
          </select>
          <label className="sr-only" htmlFor="del-d">
            Due
          </label>
          <input id="del-d" type="date" className="input" value={newDel.due} onChange={(e) => setNewDel({ ...newDel, due: e.target.value })} />
          <button
            type="button"
            className="btn-soft"
            onClick={() => {
              if (!newDel.title.trim()) return;
              up({ deliverables: [...t.deliverables, { id: uid('dl'), title: newDel.title.trim(), owedBy: newDel.owedBy, due: newDel.due || undefined, done: false }] });
              setNewDel({ title: '', owedBy: 'me', due: '' });
            }}
          >
            Add
          </button>
        </div>
      </div>
      <Field label="Notes" htmlFor="tr-n">
        <textarea id="tr-n" className="input" value={t.notes ?? ''} onChange={(e) => up({ notes: e.target.value })} />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {trade && (
            <button
              type="button"
              className="btn-ghost text-coral"
              onClick={() => {
                if (confirm('Delete this trade?')) {
                  store.deleteTrade(trade.id);
                  onDone();
                }
              }}
            >
              <Trash2 size={16} aria-hidden="true" /> Delete
            </button>
          )}
          {trade && (
            <Link to={`/guest-list?trade=${trade.id}`} className="btn-soft">
              Share proposal
            </Link>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-soft" onClick={onDone}>
            Cancel
          </button>
          <button className="btn-primary">Save trade</button>
        </div>
      </div>
    </form>
  );
}
