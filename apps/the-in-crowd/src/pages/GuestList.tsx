import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Copy, Info, ShieldCheck } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { ShareableField } from '@/data/types';
import { resolveGuestView } from '@/data/selectors';
import { EmptyState, Field, PageHeader, money, useToast } from '@/components/ui/primitives';
import { Wordmark } from '@/components/art/Brand';
import { formatShortDate } from '@/lib/time';

const FIELDS: { v: ShareableField; l: string }[] = [
  { v: 'name', l: 'Their first name' },
  { v: 'owner_message', l: 'My message' },
  { v: 'trade_terms', l: 'Trade terms & values' },
  { v: 'proposed_dates', l: 'Proposed dates' },
  { v: 'deliverables', l: 'Deliverables' },
];

export default function GuestList() {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const [params] = useSearchParams();
  const preTrade = params.get('trade') ?? '';
  const [creatorId, setCreatorId] = useState(() => state.trades.find((t) => t.id === preTrade)?.creatorId ?? state.creators[0]?.id ?? '');
  const [tradeId, setTradeId] = useState(preTrade);
  const [fields, setFields] = useState<ShareableField[]>(['name', 'owner_message', 'trade_terms', 'proposed_dates', 'deliverables']);
  const [msg, setMsg] = useState('');
  const [days, setDays] = useState(7);
  const trades = state.trades.filter((t) => t.creatorId === creatorId);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader title="The Guest List" subtitle="Invite a collaborator to view a proposal — they only see what you choose." />
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-white/70 p-3 text-sm ring-1 ring-black/5">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        Demo mode: links open in this browser only. In production, tokens are hashed and checked by a server-side function with expiry and revocation (see docs/SECURITY.md).
      </p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <form
          className="panel space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!creatorId) return toast('Pick a collaborator', 'error');
            const inv = store.createInvitation(creatorId, { tradeId: tradeId || undefined, sharedFields: fields, message: msg || undefined, days });
            navigator.clipboard?.writeText(`${origin}/guest/${inv.token}`).catch(() => {});
            toast('Invitation created — link copied');
          }}
        >
          <h2 className="font-display text-2xl">New invitation</h2>
          <Field label="Collaborator" htmlFor="gl-c">
            <select id="gl-c" className="input" value={creatorId} onChange={(e) => (setCreatorId(e.target.value), setTradeId(''))}>
              {state.creators.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Proposal (trade)" htmlFor="gl-t">
            <select id="gl-t" className="input" value={tradeId} onChange={(e) => setTradeId(e.target.value)}>
              <option value="">— message only —</option>
              {trades.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.iProvide} ↔ {t.iReceive}
                </option>
              ))}
            </select>
          </Field>
          <fieldset>
            <legend className="label">Share</legend>
            {FIELDS.map((f) => (
              <label key={f.v} className="flex items-center gap-2 py-1 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-pink-hot"
                  checked={fields.includes(f.v)}
                  onChange={(e) => setFields(e.target.checked ? [...fields, f.v] : fields.filter((x) => x !== f.v))}
                />
                {f.l}
              </label>
            ))}
            <p className="mt-1 flex items-center gap-1 text-xs text-black/60">
              <ShieldCheck size={14} aria-hidden="true" /> Private notes, contact details, costs and your calendar are never shared.
            </p>
          </fieldset>
          <Field label="Message" htmlFor="gl-m">
            <textarea id="gl-m" className="input" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="So excited to work together 💕" />
          </Field>
          <Field label="Expires after" htmlFor="gl-d">
            <select id="gl-d" className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[1, 3, 7, 14, 30].map((d) => (
                <option key={d} value={d}>
                  {d} day{d > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </Field>
          <button className="btn-primary w-full" disabled={!state.creators.length}>
            Create invitation link
          </button>
        </form>

        <section aria-labelledby="sent">
          <h2 id="sent" className="mb-2 text-lg font-bold">
            Invitations
          </h2>
          {state.invitations.length === 0 ? (
            <EmptyState title="No invitations yet" body="Create one to share a proposal." />
          ) : (
            <ul className="space-y-2">
              {state.invitations.map((i) => {
                const c = state.creators.find((x) => x.id === i.creatorId);
                const expired = Date.parse(i.expiresAt) < Date.now();
                const url = `${origin}/guest/${i.token}`;
                return (
                  <li key={i.id} className="card flex flex-wrap items-center gap-2 p-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{c?.name}</div>
                      <div className="text-xs text-black/60">
                        {expired ? 'Expired' : `Expires ${new Date(i.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`} · {i.status}
                      </div>
                    </div>
                    <Link className="btn-soft" to={`/guest/${i.token}`}>
                      Preview
                    </Link>
                    <button className="btn-soft" onClick={() => navigator.clipboard?.writeText(url).then(() => toast('Link copied'), () => toast(url))} aria-label="Copy invitation link">
                      <Copy size={14} />
                    </button>
                    {i.status !== 'revoked' && (
                      <button className="btn-ghost text-coral" onClick={() => store.setInvitationStatus(i.id, 'revoked')}>
                        Revoke
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** Public collaborator view — renders ONLY the projected guest view. */
export function GuestPortal() {
  const { token = '' } = useParams();
  const state = useClub();
  const store = useStore();
  const [done, setDone] = useState<string | null>(null);
  const res = resolveGuestView(state, token);
  return (
    <div className="zebra-bg min-h-full p-4">
      <div className="mx-auto max-w-lg overflow-hidden rounded-3xl bg-blush shadow-pop">
        <div className="bg-ink p-6">
          <Wordmark compact />
        </div>
        <div className="space-y-4 p-6">
          {!res.ok ? (
            <p className="text-center font-semibold" role="alert">
              {res.reason === 'expired' ? 'This invitation has expired.' : res.reason === 'revoked' ? 'This invitation is no longer active.' : 'Invitation not found.'}
            </p>
          ) : (
            <>
              <h1 className="font-display text-3xl">{res.view.guestFirstName ? `Hey ${res.view.guestFirstName}!` : "You're invited!"}</h1>
              {res.view.message && <p className="rounded-2xl bg-white p-3">{res.view.message}</p>}
              {res.view.trade && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-xl bg-lilac-soft p-3">
                      <div className="text-xs font-semibold">You provide</div>
                      <div className="font-bold">{res.view.trade.youProvide}</div>
                      <div className="text-xs">est. {money(res.view.trade.youProvideValue)}</div>
                    </div>
                    <div className="rounded-xl bg-lime-soft p-3">
                      <div className="text-xs font-semibold">You receive</div>
                      <div className="font-bold">{res.view.trade.youReceive}</div>
                      <div className="text-xs">est. {money(res.view.trade.youReceiveValue)}</div>
                    </div>
                  </div>
                  <p className="text-sm">{res.view.trade.cashNote}</p>
                  {res.view.trade.proposedDates && <p className="text-sm">Proposed: {res.view.trade.proposedDates.map(formatShortDate).join(', ') || 'TBD'}</p>}
                  {res.view.trade.deliverables && (
                    <ul className="list-inside list-disc text-sm">
                      {res.view.trade.deliverables.map((d, i) => (
                        <li key={i}>
                          {d.title} — {d.owedBy === 'you' ? 'you' : 'host'}
                          {d.due ? ` by ${formatShortDate(d.due)}` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {done ? (
                <p className="rounded-2xl bg-lime p-3 text-center font-semibold" role="status">
                  {done}
                </p>
              ) : (
                <div className="flex gap-2">
                  <button className="btn-primary flex-1" onClick={() => (store.setInvitationStatus(res.invitation.id, 'accepted'), setDone('Accepted — the host will be in touch 💕'))}>
                    Accept
                  </button>
                  <button className="btn-soft flex-1" onClick={() => (store.setInvitationStatus(res.invitation.id, 'declined'), setDone('Declined — thanks for letting us know.'))}>
                    Decline
                  </button>
                </div>
              )}
              <p className="text-center text-xs text-black/50">Link expires {new Date(res.view.expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
