import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarPlus, ExternalLink, ImagePlus, Lock, MessageCircle, Search, Star, Trash2, UserPlus } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import { CREATOR_CATEGORIES, type Creator, type CreatorCategory } from '@/data/types';
import { instagramDmUrl, instagramUrl, parseSocialUrl, tiktokUrl, tradeBalance } from '@/data/selectors';
import { Avatar, DemoBadge, Dialog, EmptyState, Field, PageHeader, money, readImageFile, useToast } from '@/components/ui/primitives';
import { useEditor } from '@/components/calendar/EventEditor';
import { formatShortDate, formatTimeIn, keyOf, todayKey } from '@/lib/time';
import { uid } from '@/lib/id';

export default function TheGirls() {
  const state = useClub();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'' | CreatorCategory>('');
  const [favOnly, setFavOnly] = useState(false);
  const [capture, setCapture] = useState<{ url?: string; text?: string } | null>(null);

  // PWA share target: /the-girls?url=…&text=… opens quick capture prefilled.
  useEffect(() => {
    const url = params.get('url') || params.get('text') || '';
    if (url) {
      setCapture({ url, text: params.get('title') ?? undefined });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return state.creators
      .filter((c) => (!cat || c.category === cat) && (!favOnly || c.favorite))
      .filter((c) =>
        !needle
          ? true
          : [c.name, c.businessName, c.instagram, c.tiktok, c.category, c.location, ...c.specialties, ...c.tags].some((x) => x?.toLowerCase().includes(needle)),
      )
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name));
  }, [state.creators, q, cat, favOnly]);

  const selected = id ? state.creators.find((c) => c.id === id) : undefined;

  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader
        title="The Girls"
        subtitle="Your creator & beauty-pro network. Private notes stay private."
        actions={
          <button className="btn-primary" onClick={() => setCapture({})}>
            <UserPlus size={18} aria-hidden="true" /> Save a creator
          </button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40" aria-hidden="true" />
          <label htmlFor="girls-search" className="sr-only">
            Search The Girls
          </label>
          <input id="girls-search" className="input pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, @handle, specialty, city, tag…" />
        </div>
        <label htmlFor="girls-cat" className="sr-only">
          Category
        </label>
        <select id="girls-cat" className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value as CreatorCategory | '')}>
          <option value="">All specialties</option>
          {CREATOR_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className={favOnly ? 'btn-ink' : 'btn-soft'} aria-pressed={favOnly} onClick={() => setFavOnly((x) => !x)}>
          <Star size={16} aria-hidden="true" /> Favorites
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title={state.creators.length ? 'No matches' : 'No one saved yet'}
          body={state.creators.length ? 'Try a different search or filter.' : 'Paste an Instagram or TikTok link to save someone you discovered.'}
          action={
            <button className="btn-primary" onClick={() => setCapture({})}>
              Save a creator
            </button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const stage = state.stages.find((s) => s.id === c.stageId);
            return (
              <li key={c.id}>
                <button onClick={() => navigate(`/the-girls/${c.id}`)} className="card flex w-full items-start gap-3 p-4 text-left transition hover:-translate-y-0.5">
                  <Avatar name={c.name} color={c.avatarColor} size={52} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 font-bold">
                      <span className="truncate">{c.name}</span>
                      {c.favorite && <Star size={14} className="shrink-0 fill-pink-hot text-pink-hot" aria-label="Favorite" />}
                    </span>
                    <span className="block truncate text-sm text-black/60">
                      {c.instagram ? `@${c.instagram}` : c.tiktok ? `@${c.tiktok}` : c.businessName || '—'} · {c.category}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1">
                      {stage && (
                        <span className="chip" style={{ background: stage.color }}>
                          {stage.name}
                        </span>
                      )}
                      {c.specialties.slice(0, 2).map((s) => (
                        <span key={s} className="chip bg-blush">
                          {s}
                        </span>
                      ))}
                      {c.isDemo && <DemoBadge />}
                    </span>
                    {c.nextFollowUp && (
                      <span className={`mt-2 block text-xs font-semibold ${c.nextFollowUp < todayKey(state.settings.timezone) ? 'text-coral' : 'text-black/60'}`}>
                        Follow up {formatShortDate(c.nextFollowUp)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!capture} onClose={() => setCapture(null)} title="Save a creator">
        {capture && <QuickCapture initialUrl={capture.url} onDone={(newId) => (setCapture(null), newId && navigate(`/the-girls/${newId}`))} />}
      </Dialog>
      <Dialog open={!!selected} onClose={() => navigate('/the-girls')} title={selected?.name ?? 'Profile'} wide>
        {selected && <Profile creator={selected} onClose={() => navigate('/the-girls')} />}
      </Dialog>
    </div>
  );
}

function QuickCapture({ initialUrl, onDone }: { initialUrl?: string; onDone: (id?: string) => void }) {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const [url, setUrl] = useState(initialUrl ?? '');
  const parsed = parseSocialUrl(url);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CreatorCategory>('Lash artist');
  const [why, setWhy] = useState('');
  const [stageId, setStageId] = useState(state.stages[0]?.id ?? '');
  const [follow, setFollow] = useState('');
  const [shots, setShots] = useState<{ id: string; src: string; alt: string }[]>([]);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const handle = parsed?.handle;
        const displayName = name.trim() || (handle ? `@${handle}` : '');
        if (!displayName) return toast('Add a name or paste a profile link', 'error');
        const c = store.addCreator({
          name: displayName,
          category,
          instagram: parsed?.platform === 'instagram' || parsed?.platform === 'other' ? handle : undefined,
          tiktok: parsed?.platform === 'tiktok' ? handle : undefined,
          website: parsed?.platform === 'other' && parsed.url.startsWith('http') ? parsed.url : undefined,
          stageId,
          nextFollowUp: follow || undefined,
          portfolio: shots,
          tags: [],
        });
        if (why.trim()) store.setPrivateNote(c.id, why.trim());
        if (follow) store.addTask(`Follow up with ${displayName}`, { due: follow, creatorId: c.id });
        toast(`${displayName} saved to The Girls 💕`);
        onDone(c.id);
      }}
    >
      <Field label="Profile or post link" htmlFor="cap-url" hint="We only read the link you paste — no scraping. Add details yourself.">
        <input id="cap-url" className="input" autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.instagram.com/handle/ or tiktok.com/@handle" />
      </Field>
      {parsed?.handle && (
        <p className="text-sm">
          Detected <strong>@{parsed.handle}</strong> on {parsed.platform === 'other' ? 'social' : parsed.platform === 'instagram' ? 'Instagram' : 'TikTok'}.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor="cap-name">
          <input id="cap-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Optional if a handle was found" />
        </Field>
        <Field label="Category" htmlFor="cap-cat">
          <select id="cap-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value as CreatorCategory)}>
            {CREATOR_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Pipeline stage" htmlFor="cap-stage">
          <select id="cap-stage" className="input" value={stageId} onChange={(e) => setStageId(e.target.value)}>
            {[...state.stages].sort((a, b) => a.position - b.position).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Follow-up reminder" htmlFor="cap-follow">
          <input id="cap-follow" type="date" className="input" value={follow} onChange={(e) => setFollow(e.target.value)} />
        </Field>
      </div>
      <Field label="Why you're interested (private note)" htmlFor="cap-why">
        <textarea id="cap-why" className="input min-h-[70px]" value={why} onChange={(e) => setWhy(e.target.value)} />
      </Field>
      <div>
        <span className="label">Screenshots / portfolio</span>
        <div className="flex flex-wrap gap-2">
          {shots.map((s) => (
            <img key={s.id} src={s.src} alt={s.alt} className="h-16 w-16 rounded-lg object-cover" />
          ))}
          <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-pink text-pink-hot">
            <ImagePlus size={20} aria-hidden="true" />
            <span className="sr-only">Upload screenshots</span>
            <input
              type="file"
              className="sr-only"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={async (e) => {
                const out = [...shots];
                for (const f of Array.from(e.target.files ?? []).slice(0, 6)) {
                  try {
                    out.push({ id: uid('img'), src: await readImageFile(f), alt: f.name });
                  } catch (err) {
                    toast(err instanceof Error ? err.message : 'Image rejected', 'error');
                  }
                }
                setShots(out);
              }}
            />
          </label>
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn-soft" onClick={() => onDone()}>
          Cancel
        </button>
        <button className="btn-primary">Save to The Girls</button>
      </div>
    </form>
  );
}

function Profile({ creator: c, onClose }: { creator: Creator; onClose: () => void }) {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const { openNew, openEdit } = useEditor();
  const tz = state.settings.timezone;
  const [tab, setTab] = useState<'profile' | 'portfolio' | 'history' | 'notes'>('profile');
  const note = state.privateNotes.find((n) => n.creatorId === c.id)?.body ?? '';
  const [noteDraft, setNoteDraft] = useState(note);
  const events = state.events.filter((e) => e.creatorId === c.id).sort((a, b) => b.start.localeCompare(a.start));
  const trades = state.trades.filter((t) => t.creatorId === c.id);
  const acts = state.activities.filter((a) => a.creatorId === c.id).slice(0, 30);
  const upd = (p: Partial<Creator>) => store.updateCreator(c.id, p);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={c.name} color={c.avatarColor} size={72} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-xl font-bold">{c.name}</h3>
            {c.isDemo && <DemoBadge />}
          </div>
          <p className="text-sm text-black/60">
            {c.category}
            {c.location ? ` · ${c.location}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {c.instagram && (
              <>
                <a className="chip bg-white ring-1 ring-black/10" href={instagramUrl(c.instagram)} target="_blank" rel="noreferrer noopener">
                  Instagram <ExternalLink size={12} aria-hidden="true" />
                </a>
                <a className="chip bg-white ring-1 ring-black/10" href={instagramDmUrl(c.instagram)} target="_blank" rel="noreferrer noopener" onClick={() => store.logActivity(c.id, 'message', 'Opened Instagram DM (manual)')}>
                  <MessageCircle size={12} aria-hidden="true" /> DM on Instagram
                </a>
              </>
            )}
            {c.tiktok && (
              <a className="chip bg-white ring-1 ring-black/10" href={tiktokUrl(c.tiktok)} target="_blank" rel="noreferrer noopener">
                TikTok <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
            {c.bookingLink && (
              <a className="chip bg-lime" href={c.bookingLink} target="_blank" rel="noreferrer noopener">
                Booking link <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-soft" aria-pressed={c.favorite} onClick={() => upd({ favorite: !c.favorite })} aria-label={c.favorite ? 'Remove favorite' : 'Mark favorite'}>
            <Star size={16} className={c.favorite ? 'fill-pink-hot text-pink-hot' : ''} />
          </button>
          <button className="btn-primary" onClick={() => (onClose(), openNew({ creatorId: c.id, title: `${c.category === 'Other' ? 'Appointment' : c.category} with ${c.name}` }))}>
            <CalendarPlus size={16} aria-hidden="true" /> Book
          </button>
        </div>
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto border-b border-black/10" role="tablist">
        {(['profile', 'portfolio', 'history', 'notes'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`whitespace-nowrap px-4 py-2 text-sm font-semibold capitalize ${tab === t ? 'border-b-2 border-pink-hot text-pink-hot' : 'text-black/60'}`}>
            {t === 'notes' ? 'Private notes' : t}
          </button>
        ))}
      </div>

      <div className="pt-4">
        {tab === 'profile' && (
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const g = (k: string) => ((f.get(k) as string) ?? '').trim() || undefined;
              const website = g('website');
              const booking = g('bookingLink');
              if ((website && !/^https?:\/\//.test(website)) || (booking && !/^https?:\/\//.test(booking))) return toast('Links must start with https://', 'error');
              upd({
                name: g('name') ?? c.name,
                businessName: g('businessName'),
                category: (g('category') as CreatorCategory) ?? c.category,
                instagram: g('instagram')?.replace(/^@/, ''),
                tiktok: g('tiktok')?.replace(/^@/, ''),
                website,
                bookingLink: booking,
                phone: g('phone'),
                email: g('email'),
                location: g('location'),
                rates: g('rates'),
                specialties: (g('specialties') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
                tags: (g('tags') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
                servicesICanOffer: g('servicesICanOffer'),
                servicesIWant: g('servicesIWant'),
                collabPreferences: g('collabPreferences'),
                nextFollowUp: g('nextFollowUp'),
                lastContact: g('lastContact'),
                rating: g('rating') ? Number(g('rating')) : undefined,
              });
              toast('Profile saved');
            }}
          >
            {(
              [
                ['name', 'Name', c.name],
                ['businessName', 'Business name', c.businessName],
                ['instagram', 'Instagram handle', c.instagram],
                ['tiktok', 'TikTok handle', c.tiktok],
                ['website', 'Website', c.website],
                ['bookingLink', 'Booking link', c.bookingLink],
                ['phone', 'Phone', c.phone],
                ['email', 'Email', c.email],
                ['location', 'Location', c.location],
                ['rates', 'Rates / service menu', c.rates],
                ['specialties', 'Specialties (comma separated)', c.specialties.join(', ')],
                ['tags', 'Tags (comma separated)', c.tags.join(', ')],
                ['servicesICanOffer', 'Services I can offer them', c.servicesICanOffer],
                ['servicesIWant', 'Services I want from them', c.servicesIWant],
                ['collabPreferences', 'Collab preferences', c.collabPreferences],
              ] as const
            ).map(([k, l, v]) => (
              <Field key={k} label={l} htmlFor={`p-${k}`}>
                <input id={`p-${k}`} name={k} className="input" defaultValue={v ?? ''} type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'} />
              </Field>
            ))}
            <Field label="Category" htmlFor="p-category">
              <select id="p-category" name="category" className="input" defaultValue={c.category}>
                {CREATOR_CATEGORIES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Last contact" htmlFor="p-last">
              <input id="p-last" name="lastContact" type="date" className="input" defaultValue={c.lastContact ?? ''} />
            </Field>
            <Field label="Next follow-up" htmlFor="p-next">
              <input id="p-next" name="nextFollowUp" type="date" className="input" defaultValue={c.nextFollowUp ?? ''} />
            </Field>
            <Field label="My experience (1–5)" htmlFor="p-rating">
              <select id="p-rating" name="rating" className="input" defaultValue={c.rating ?? ''}>
                <option value="">—</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {'★'.repeat(n)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex items-end justify-between gap-2 sm:col-span-2">
              <button
                type="button"
                className="btn-ghost text-coral"
                onClick={() => {
                  if (confirm(`Delete ${c.name}? Their trades, threads and invitations are removed; appointments are kept but unlinked.`)) {
                    store.deleteCreator(c.id);
                    onClose();
                  }
                }}
              >
                <Trash2 size={16} aria-hidden="true" /> Delete
              </button>
              <div className="flex gap-2">
                <button type="button" className="btn-soft" onClick={() => navigate('/girl-talk?creator=' + c.id)}>
                  <MessageCircle size={16} aria-hidden="true" /> Girl Talk
                </button>
                <button className="btn-primary">Save profile</button>
              </div>
            </div>
          </form>
        )}

        {tab === 'portfolio' && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {c.portfolio.map((p) => (
              <figure key={p.id} className="relative">
                <img src={p.src} alt={p.alt} className="aspect-square w-full rounded-xl object-cover" />
                <button className="absolute right-1 top-1 rounded-full bg-ink p-1 text-white" aria-label={`Remove ${p.alt}`} onClick={() => upd({ portfolio: c.portfolio.filter((x) => x.id !== p.id) })}>
                  <Trash2 size={12} />
                </button>
              </figure>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-pink text-sm font-semibold text-pink-hot hover:bg-blush">
              <ImagePlus aria-hidden="true" /> Upload
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={async (e) => {
                  const out = [...c.portfolio];
                  for (const f of Array.from(e.target.files ?? []).slice(0, 8)) {
                    try {
                      out.push({ id: uid('img'), src: await readImageFile(f), alt: f.name });
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Image rejected', 'error');
                    }
                  }
                  upd({ portfolio: out });
                }}
              />
            </label>
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-5">
            <section>
              <h4 className="mb-2 font-bold">Appointments</h4>
              {events.length ? (
                <ul className="space-y-1">
                  {events.map((e) => (
                    <li key={e.id}>
                      <button className="flex w-full justify-between rounded-lg bg-white p-2 text-left text-sm hover:bg-blush" onClick={() => (onClose(), openEdit(e.id))}>
                        <span>
                          {e.emoji} {e.title}
                        </span>
                        <span className="text-black/60">
                          {formatShortDate(keyOf(e.start, tz))} · {formatTimeIn(e.start, tz)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-black/60">No appointments linked yet.</p>
              )}
            </section>
            <section>
              <h4 className="mb-2 font-bold">Trades</h4>
              {trades.length ? (
                <ul className="space-y-1 text-sm">
                  {trades.map((t) => (
                    <li key={t.id} className="rounded-lg bg-white p-2">
                      {t.iProvide} ({money(t.iProvideValue)}) ↔ {t.iReceive} ({money(t.iReceiveValue)}) · <strong>{t.status.replace('_', ' ')}</strong>
                      {!tradeBalance(t).fullyDone && ' · obligations open'}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-black/60">No trades yet.</p>
              )}
            </section>
            <section>
              <h4 className="mb-2 font-bold">Activity</h4>
              <ol className="space-y-1 border-l-2 border-pink pl-3 text-sm">
                {acts.map((a) => (
                  <li key={a.id}>
                    <span className="text-black/50">{new Date(a.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: tz })}</span> — {a.summary}
                  </li>
                ))}
                {!acts.length && <li className="text-black/60">No activity yet.</li>}
              </ol>
            </section>
          </div>
        )}

        {tab === 'notes' && (
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm text-black/70">
              <Lock size={16} aria-hidden="true" /> Only you can see these. They are stored separately and never included in shared invitations.
            </p>
            <label htmlFor="pn" className="sr-only">
              Private notes
            </label>
            <textarea id="pn" className="input min-h-[160px]" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
            <div className="mt-2 flex justify-end">
              <button
                className="btn-primary"
                onClick={() => {
                  store.setPrivateNote(c.id, noteDraft);
                  toast('Private note saved');
                }}
              >
                Save note
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
