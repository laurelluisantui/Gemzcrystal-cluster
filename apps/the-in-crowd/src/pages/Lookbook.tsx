import { useState } from 'react';
import { ExternalLink, ImagePlus, Link2, Plus, Trash2 } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { ContentOpportunity, ContentType } from '@/data/types';
import { EmptyState, Field, PageHeader, readImageFile, useToast } from '@/components/ui/primitives';
import { formatShortDate } from '@/lib/time';

const CT: { v: ContentType; l: string }[] = [
  { v: 'reel', l: 'Reel' },
  { v: 'tiktok', l: 'TikTok' },
  { v: 'story', l: 'Story' },
  { v: 'collab_post', l: 'Collab post' },
  { v: 'photos', l: 'Photos' },
  { v: 'before_after', l: 'Before & after' },
];
const CS: ContentOpportunity['status'][] = ['idea', 'planned', 'shot', 'edited', 'posted'];

export default function Lookbook() {
  const [tab, setTab] = useState<'boards' | 'content'>('boards');
  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader title="The Lookbook" subtitle="Inspiration boards and the content plan for your appointments." />
      <div className="mb-4 flex gap-1 rounded-2xl bg-white p-1 shadow-card ring-1 ring-black/5 sm:w-fit" role="tablist">
        {(['boards', 'content'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`flex-1 rounded-xl px-4 py-1.5 text-sm font-semibold ${tab === t ? 'bg-pink-hot text-white' : ''}`} onClick={() => setTab(t)}>
            {t === 'boards' ? 'Inspiration boards' : 'Content plan'}
          </button>
        ))}
      </div>
      {tab === 'boards' ? <Boards /> : <ContentPlan />}
    </div>
  );
}

function Boards() {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const [boardId, setBoardId] = useState<string | null>(state.boards[0]?.id ?? null);
  const board = state.boards.find((b) => b.id === boardId) ?? state.boards[0];
  const [link, setLink] = useState('');
  const [caption, setCaption] = useState('');

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr]">
      <div>
        <ul className="space-y-1">
          {state.boards.map((b) => (
            <li key={b.id}>
              <button aria-current={b.id === board?.id} className={`w-full rounded-xl px-3 py-2 text-left text-sm font-semibold ${b.id === board?.id ? 'bg-ink text-white' : 'bg-white/70 hover:bg-white'}`} onClick={() => setBoardId(b.id)}>
                {b.name} <span className="opacity-60">({b.items.length})</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          className="btn-soft mt-2 w-full"
          onClick={() => {
            const n = prompt('Board name (e.g. Nail inspo, Holiday glam)');
            if (n) setBoardId(store.addBoard(n).id);
          }}
        >
          <Plus size={16} aria-hidden="true" /> New board
        </button>
      </div>
      {!board ? (
        <EmptyState title="No boards yet" body="Create a board for hair, nails, lashes or an event look." />
      ) : (
        <section aria-label={board.name}>
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <form
              className="flex flex-1 flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  store.addBoardItem(board.id, { kind: 'link', url: link.trim(), caption: caption.trim() || undefined });
                  setLink('');
                  setCaption('');
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Invalid link', 'error');
                }
              }}
            >
              <label htmlFor="lb-link" className="sr-only">
                Saved link
              </label>
              <input id="lb-link" className="input min-w-[200px] flex-1" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste an Instagram / TikTok / Pinterest link" />
              <label htmlFor="lb-cap" className="sr-only">
                Caption
              </label>
              <input id="lb-cap" className="input w-40" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption" />
              <button className="btn-ink" disabled={!link.trim()}>
                <Link2 size={16} aria-hidden="true" /> Save link
              </button>
            </form>
            <label className="btn-primary cursor-pointer">
              <ImagePlus size={16} aria-hidden="true" /> Upload images
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={async (e) => {
                  for (const f of Array.from(e.target.files ?? []).slice(0, 10)) {
                    try {
                      store.addBoardItem(board.id, { kind: 'image', src: await readImageFile(f), caption: f.name.replace(/\.[^.]+$/, '') });
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Image rejected', 'error');
                    }
                  }
                }}
              />
            </label>
            <button
              className="btn-ghost text-coral"
              onClick={() => {
                if (confirm(`Delete board “${board.name}”?`)) store.deleteBoard(board.id);
              }}
            >
              <Trash2 size={16} aria-hidden="true" /> Delete board
            </button>
          </div>
          {board.items.length === 0 ? (
            <EmptyState title="Empty board" body="Upload images or save links to start collecting looks." />
          ) : (
            <ul className="columns-2 gap-3 sm:columns-3 xl:columns-4">
              {board.items.map((it) => (
                <li key={it.id} className="mb-3 break-inside-avoid">
                  <figure className="polaroid relative">
                    {it.kind === 'image' && it.src ? (
                      <img src={it.src} alt={it.caption ?? 'Inspiration image'} className="w-full rounded-sm" />
                    ) : (
                      <a href={it.url} target="_blank" rel="noreferrer noopener" className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-sm bg-blush p-3 text-center text-xs font-semibold">
                        <ExternalLink aria-hidden="true" />
                        <span className="break-all">{it.url ? new URL(it.url).hostname.replace('www.', '') : 'link'}</span>
                      </a>
                    )}
                    <figcaption className="mt-1 px-1 font-script text-lg leading-5">{it.caption}</figcaption>
                    <div className="mt-1 flex items-center gap-1 px-1">
                      <label className="sr-only" htmlFor={`att-${it.id}`}>
                        Attach to appointment
                      </label>
                      <select
                        id={`att-${it.id}`}
                        className="input min-h-[28px] py-0.5 text-[11px]"
                        value={it.attachedEventId ?? ''}
                        onChange={(e) => store.updateBoardItem(board.id, it.id, { attachedEventId: e.target.value || undefined })}
                      >
                        <option value="">Attach to appointment…</option>
                        {state.events.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.title}
                          </option>
                        ))}
                      </select>
                      <button className="btn-icon h-7 w-7 shrink-0" aria-label="Remove item" onClick={() => store.removeBoardItem(board.id, it.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </figure>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function ContentPlan() {
  const state = useClub();
  const store = useStore();
  const [title, setTitle] = useState('');
  return (
    <div>
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          store.addContent({ title: title.trim(), type: 'reel', status: 'idea', approval: 'not_needed' });
          setTitle('');
        }}
      >
        <label htmlFor="ct-new" className="sr-only">
          New content idea
        </label>
        <input id="ct-new" className="input max-w-md" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New content opportunity…" />
        <button className="btn-primary">
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </form>
      {state.content.length === 0 ? (
        <EmptyState title="No content planned" body="Create content opportunities here or from the appointment editor." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {state.content.map((c) => {
            const ev = state.events.find((e) => e.id === c.eventId);
            return (
              <li key={c.id} className="card space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <label className="sr-only" htmlFor={`ctt-${c.id}`}>
                    Title
                  </label>
                  <input id={`ctt-${c.id}`} className="input font-bold" defaultValue={c.title} onBlur={(e) => store.updateContent(c.id, { title: e.target.value })} />
                  <button className="btn-icon" aria-label={`Delete ${c.title}`} onClick={() => store.deleteContent(c.id)}>
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Type" htmlFor={`ty-${c.id}`}>
                    <select id={`ty-${c.id}`} className="input" value={c.type} onChange={(e) => store.updateContent(c.id, { type: e.target.value as ContentType })}>
                      {CT.map((t) => (
                        <option key={t.v} value={t.v}>
                          {t.l}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Status" htmlFor={`st-${c.id}`}>
                    <select id={`st-${c.id}`} className="input" value={c.status} onChange={(e) => store.updateContent(c.id, { status: e.target.value as ContentOpportunity['status'] })}>
                      {CS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Publish by" htmlFor={`du-${c.id}`}>
                    <input id={`du-${c.id}`} type="date" className="input" value={c.due ?? ''} onChange={(e) => store.updateContent(c.id, { due: e.target.value || undefined })} />
                  </Field>
                  <Field label="Approval" htmlFor={`ap-${c.id}`}>
                    <select id={`ap-${c.id}`} className="input" value={c.approval} onChange={(e) => store.updateContent(c.id, { approval: e.target.value as ContentOpportunity['approval'] })}>
                      <option value="not_needed">Not needed</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                    </select>
                  </Field>
                  <Field label="Linked appointment" htmlFor={`ev-${c.id}`}>
                    <select id={`ev-${c.id}`} className="input" value={c.eventId ?? ''} onChange={(e) => store.updateContent(c.id, { eventId: e.target.value || undefined })}>
                      <option value="">—</option>
                      {state.events.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Creator" htmlFor={`cr-${c.id}`}>
                    <select id={`cr-${c.id}`} className="input" value={c.creatorId ?? ''} onChange={(e) => store.updateContent(c.id, { creatorId: e.target.value || undefined })}>
                      <option value="">—</option>
                      {state.creators.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Brand tags / usage permissions" htmlFor={`bt-${c.id}`}>
                  <input id={`bt-${c.id}`} className="input" defaultValue={[c.brandTags, c.usagePermission].filter(Boolean).join(' · ')} onBlur={(e) => store.updateContent(c.id, { brandTags: e.target.value, usagePermission: undefined })} />
                </Field>
                {ev && <p className="text-xs text-black/60">From “{ev.title}”{c.due ? ` · due ${formatShortDate(c.due)}` : ''}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
