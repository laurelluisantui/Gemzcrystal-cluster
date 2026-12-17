import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, ExternalLink, Info, Plus, Trash2 } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { Channel, Message } from '@/data/types';
import { fillTemplate, instagramDmUrl, tiktokUrl } from '@/data/selectors';
import { Avatar, Dialog, EmptyState, Field, PageHeader, useToast } from '@/components/ui/primitives';

const CHANNELS: { v: Channel; l: string }[] = [
  { v: 'instagram', l: 'Instagram' },
  { v: 'tiktok', l: 'TikTok' },
  { v: 'email', l: 'Email' },
  { v: 'sms', l: 'Text' },
  { v: 'in_person', l: 'In person' },
  { v: 'other', l: 'Other' },
];

export default function GirlTalk() {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const [params] = useSearchParams();
  const [activeId, setActiveId] = useState<string | null>(state.threads[0]?.id ?? null);
  const [newOpen, setNewOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [body, setBody] = useState('');
  const [direction, setDirection] = useState<Message['direction']>('sent');

  useEffect(() => {
    const cid = params.get('creator');
    if (!cid) return;
    const t = state.threads.find((x) => x.creatorId === cid);
    if (t) setActiveId(t.id);
    else setNewOpen(true);
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = state.threads.find((t) => t.id === activeId);
  const creator = active ? state.creators.find((c) => c.id === active.creatorId) : undefined;
  useEffect(() => {
    if (active?.unread) store.markThreadRead(active.id);
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const threads = useMemo(() => [...state.threads].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [state.threads]);

  function deepLink(): { href: string; label: string } | null {
    if (!active || !creator) return null;
    if (active.channel === 'instagram' && creator.instagram) return { href: instagramDmUrl(creator.instagram), label: 'Open Instagram DM' };
    if (active.channel === 'tiktok' && creator.tiktok) return { href: tiktokUrl(creator.tiktok), label: 'Open TikTok profile' };
    if (active.channel === 'email' && creator.email) return { href: `mailto:${creator.email}?subject=${encodeURIComponent(active.subject)}&body=${encodeURIComponent(body)}`, label: 'Open email app' };
    if (active.channel === 'sms' && creator.phone) return { href: `sms:${creator.phone}?&body=${encodeURIComponent(body)}`, label: 'Open messages app' };
    return null;
  }
  const link = deepLink();

  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader
        title="Girl Talk"
        subtitle="Threads, outreach templates and a log of every conversation."
        actions={
          <>
            <button className="btn-soft" onClick={() => setTplOpen(true)}>
              Templates
            </button>
            <button className="btn-primary" onClick={() => setNewOpen(true)} disabled={!state.creators.length}>
              <Plus size={18} aria-hidden="true" /> New thread
            </button>
          </>
        }
      />
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-lime/60 p-3 text-sm">
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        The In Crowd doesn’t send DMs. Use the deep link to message in the real app, then log what was said here. Every entry is marked “logged manually”.
      </p>

      {threads.length === 0 ? (
        <EmptyState title="No conversations yet" body="Start a thread with someone from The Girls." />
      ) : (
        <div className="grid gap-4 md:grid-cols-[280px_1fr]">
          <ul className="space-y-2" aria-label="Threads">
            {threads.map((t) => {
              const c = state.creators.find((x) => x.id === t.creatorId);
              return (
                <li key={t.id}>
                  <button
                    onClick={() => setActiveId(t.id)}
                    aria-current={t.id === activeId}
                    className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left ${t.id === activeId ? 'bg-pink-hot text-white' : 'bg-white/80 hover:bg-white'}`}
                  >
                    {c && <Avatar name={c.name} color={c.avatarColor} size={36} />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{c?.name ?? 'Unknown'}</span>
                      <span className={`block truncate text-xs ${t.id === activeId ? 'text-white/80' : 'text-black/60'}`}>
                        {CHANNELS.find((x) => x.v === t.channel)?.l} · {t.subject}
                      </span>
                    </span>
                    {t.unread > 0 && <span className="h-2.5 w-2.5 rounded-full bg-pink-hot ring-2 ring-white" aria-label="unread" />}
                  </button>
                </li>
              );
            })}
          </ul>

          {active && (
            <section className="card flex min-h-[420px] flex-col p-4" aria-label={`Conversation with ${creator?.name ?? ''}`}>
              <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-3">
                <div>
                  <h2 className="font-bold">{creator?.name}</h2>
                  <p className="text-xs text-black/60">{active.subject}</p>
                </div>
                {link ? (
                  <a className="btn-soft" href={link.href} target="_blank" rel="noreferrer noopener">
                    {link.label} <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-xs text-black/50">Add a handle/contact to the profile for a deep link</span>
                )}
              </header>
              <ol className="flex-1 space-y-2 overflow-y-auto" aria-live="polite">
                {active.messages.map((m) => (
                  <li key={m.id} className={`flex ${m.direction === 'sent' ? 'justify-end' : m.direction === 'note' ? 'justify-center' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.direction === 'sent' ? 'bg-pink text-ink' : m.direction === 'note' ? 'bg-lime/60 italic' : 'bg-white ring-1 ring-black/10'}`}>
                      {m.body}
                      <div className="mt-1 text-[10px] text-black/50">
                        {m.direction === 'note' ? 'Note' : m.direction === 'sent' ? 'You' : creator?.name.split(' ')[0]} · logged manually ·{' '}
                        {new Date(m.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: state.settings.timezone })}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              <form
                className="mt-3 space-y-2 border-t border-black/5 pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  store.logMessage(active.id, direction, body);
                  setBody('');
                  toast('Logged ✓');
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="dir" className="text-xs font-semibold">
                    Log as
                  </label>
                  <select id="dir" className="input w-auto" value={direction} onChange={(e) => setDirection(e.target.value as Message['direction'])}>
                    <option value="sent">Message I sent</option>
                    <option value="received">Reply I received</option>
                    <option value="note">Private note</option>
                  </select>
                  <label htmlFor="tpl-pick" className="sr-only">
                    Insert template
                  </label>
                  <select
                    id="tpl-pick"
                    className="input w-auto"
                    value=""
                    onChange={(e) => {
                      const tpl = state.templates.find((x) => x.id === e.target.value);
                      if (tpl) setBody(fillTemplate(tpl.body, { name: creator?.name.split(' ')[0], specialty: creator?.specialties[0] ?? creator?.category.toLowerCase(), myService: creator?.servicesICanOffer, theirService: creator?.servicesIWant }));
                    }}
                  >
                    <option value="">Insert template…</option>
                    {state.templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    disabled={!body}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(body);
                        toast('Copied — paste it in the app');
                      } catch {
                        toast('Copy failed — select the text manually', 'error');
                      }
                    }}
                  >
                    <Copy size={14} aria-hidden="true" /> Copy
                  </button>
                </div>
                <label htmlFor="msg" className="sr-only">
                  Message text
                </label>
                <textarea id="msg" className="input min-h-[70px]" value={body} onChange={(e) => setBody(e.target.value)} placeholder="What was said…" />
                <div className="flex justify-end">
                  <button className="btn-primary" disabled={!body.trim()}>
                    Log it
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      )}

      <Dialog open={newOpen} onClose={() => setNewOpen(false)} title="New thread">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const t = store.addThread(f.get('c') as string, f.get('ch') as Channel, (f.get('s') as string) || 'Hello');
            setActiveId(t.id);
            setNewOpen(false);
          }}
        >
          <Field label="With" htmlFor="nt-c">
            <select id="nt-c" name="c" className="input" defaultValue={params.get('creator') ?? state.creators[0]?.id}>
              {state.creators.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Channel" htmlFor="nt-ch">
            <select id="nt-ch" name="ch" className="input">
              {CHANNELS.map((c) => (
                <option key={c.v} value={c.v}>
                  {c.l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject" htmlFor="nt-s">
            <input id="nt-s" name="s" className="input" placeholder="Collab idea" />
          </Field>
          <div className="flex justify-end">
            <button className="btn-primary">Start thread</button>
          </div>
        </form>
      </Dialog>

      <Dialog open={tplOpen} onClose={() => setTplOpen(false)} title="Outreach templates" wide>
        <p className="mb-3 text-sm text-black/60">
          Placeholders: {'{name}'}, {'{specialty}'}, {'{myService}'}, {'{theirService}'}.
        </p>
        <ul className="space-y-3">
          {state.templates.map((t) => (
            <li key={t.id} className="card p-3">
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  store.saveTemplate({ id: t.id, name: f.get('n') as string, body: f.get('b') as string });
                  toast('Template saved');
                }}
              >
                <label className="sr-only" htmlFor={`tn-${t.id}`}>
                  Template name
                </label>
                <input id={`tn-${t.id}`} name="n" className="input font-semibold" defaultValue={t.name} />
                <label className="sr-only" htmlFor={`tb-${t.id}`}>
                  Template body
                </label>
                <textarea id={`tb-${t.id}`} name="b" className="input min-h-[80px]" defaultValue={t.body} />
                <div className="flex justify-between">
                  <button type="button" className="btn-ghost text-coral" onClick={() => store.deleteTemplate(t.id)}>
                    <Trash2 size={14} aria-hidden="true" /> Delete
                  </button>
                  <button className="btn-soft">Save</button>
                </div>
              </form>
            </li>
          ))}
        </ul>
        <button className="btn-primary mt-3" onClick={() => store.saveTemplate({ name: 'New template', body: 'Hi {name}! ' })}>
          <Plus size={16} aria-hidden="true" /> Add template
        </button>
      </Dialog>
    </div>
  );
}
