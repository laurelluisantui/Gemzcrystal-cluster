import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { Creator, PipelineStage } from '@/data/types';
import { Avatar, PageHeader, useToast } from '@/components/ui/primitives';
import { formatShortDate, todayKey } from '@/lib/time';

const PRIORITY: Record<Creator['priority'], string> = { high: 'bg-coral text-white', medium: 'bg-lime text-ink', low: 'bg-white text-black/60 ring-1 ring-black/10' };

export default function Lineup() {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const stages = [...state.stages].sort((a, b) => a.position - b.position);
  const today = todayKey(state.settings.timezone);

  function moveTo(c: Creator, s: PipelineStage) {
    if (c.stageId === s.id) return;
    const prev = c.stageId;
    store.moveCreatorToStage(c.id, s.id);
    toast(`${c.name} → ${s.name}`, 'info', { label: 'Undo', run: () => store.moveCreatorToStage(c.id, prev) });
  }

  return (
    <div className="canvas-bg min-h-full p-3 md:p-6">
      <PageHeader
        title="The Lineup"
        subtitle="Your collab pipeline. Drag cards between stages, or use the arrow buttons."
        actions={
          <button
            className="btn-soft"
            onClick={() => {
              const name = prompt('New stage name');
              if (name) store.addStage(name);
            }}
          >
            <Plus size={16} aria-hidden="true" /> Add stage
          </button>
        }
      />

      <div className="scrollbar-thin -mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-4 md:-mx-6 md:px-6" role="list" aria-label="Pipeline stages">
        {stages.map((s, i) => {
          const cards = state.creators.filter((c) => c.stageId === s.id);
          return (
            <section
              key={s.id}
              role="listitem"
              aria-label={`${s.name}, ${cards.length} creators`}
              className={`flex w-[78vw] max-w-[290px] shrink-0 snap-start flex-col rounded-3xl bg-white/60 p-2 ring-1 sm:w-[270px] ${overStage === s.id ? 'ring-2 ring-pink-hot' : 'ring-black/5'}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOverStage(s.id);
              }}
              onDragLeave={() => setOverStage((x) => (x === s.id ? null : x))}
              onDrop={(e) => {
                e.preventDefault();
                setOverStage(null);
                const c = state.creators.find((x) => x.id === (dragId ?? e.dataTransfer.getData('text/plain')));
                if (c) moveTo(c, s);
                setDragId(null);
              }}
            >
              <header className="mb-2 flex items-center gap-2 rounded-2xl px-3 py-2" style={{ background: s.color }}>
                {editing === s.id ? (
                  <form
                    className="flex flex-1 gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      store.renameStage(s.id, new FormData(e.currentTarget).get('n') as string);
                      setEditing(null);
                    }}
                  >
                    <label className="sr-only" htmlFor={`stage-${s.id}`}>
                      Stage name
                    </label>
                    <input id={`stage-${s.id}`} name="n" autoFocus defaultValue={s.name} className="input min-h-[32px] py-1" />
                    <button className="btn-icon h-8 w-8" aria-label="Save stage name">
                      <Check size={16} />
                    </button>
                  </form>
                ) : (
                  <>
                    <h2 className="flex-1 text-sm font-bold">{s.name}</h2>
                    <span className="chip bg-white/70">{cards.length}</span>
                    <button className="btn-icon h-7 w-7" aria-label={`Rename ${s.name}`} onClick={() => setEditing(s.id)}>
                      <Pencil size={14} />
                    </button>
                    <button className="btn-icon h-7 w-7" disabled={i === 0} aria-label={`Move ${s.name} stage left`} onClick={() => store.moveStage(s.id, -1)}>
                      <ArrowLeft size={14} />
                    </button>
                    <button className="btn-icon h-7 w-7" disabled={i === stages.length - 1} aria-label={`Move ${s.name} stage right`} onClick={() => store.moveStage(s.id, 1)}>
                      <ArrowRight size={14} />
                    </button>
                    <button
                      className="btn-icon h-7 w-7"
                      aria-label={`Delete ${s.name} stage`}
                      onClick={() => {
                        if (!store.deleteStage(s.id)) toast('Move everyone out of this stage before deleting it.', 'warn');
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </header>
              <ul className="flex min-h-[80px] flex-1 flex-col gap-2">
                {cards.map((c) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={(e) => {
                      setDragId(c.id);
                      e.dataTransfer.setData('text/plain', c.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => setDragId(null)}
                    className={`card cursor-grab p-3 ${dragId === c.id ? 'opacity-50' : ''}`}
                    data-testid="lineup-card"
                  >
                    <button className="flex w-full items-center gap-2 text-left" onClick={() => navigate(`/the-girls/${c.id}`)}>
                      <Avatar name={c.name} color={c.avatarColor} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{c.name}</span>
                        <span className="block truncate text-xs text-black/60">{c.category}</span>
                      </span>
                      <span className={`chip ${PRIORITY[c.priority]}`}>{c.priority}</span>
                    </button>
                    {c.proposedCollab && <p className="mt-2 text-xs">💡 {c.proposedCollab}</p>}
                    {c.nextAction && <p className="mt-1 text-xs text-black/70">Next: {c.nextAction}</p>}
                    {c.nextFollowUp && (
                      <p className={`mt-1 flex items-center gap-1 text-xs font-semibold ${c.nextFollowUp < today ? 'text-coral' : 'text-black/60'}`}>
                        <CalendarDays size={12} aria-hidden="true" /> {c.nextFollowUp < today ? 'Overdue · ' : ''}
                        {formatShortDate(c.nextFollowUp)}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <button className="btn-icon h-8 w-8" disabled={i === 0} onClick={() => moveTo(c, stages[i - 1]!)} aria-label={`Move ${c.name} back to ${stages[i - 1]?.name ?? ''}`}>
                        <ArrowLeft size={16} />
                      </button>
                      <label className="sr-only" htmlFor={`mv-${c.id}`}>
                        Stage for {c.name}
                      </label>
                      <select id={`mv-${c.id}`} className="input min-h-[32px] flex-1 py-1 text-xs" value={c.stageId} onChange={(e) => moveTo(c, stages.find((x) => x.id === e.target.value)!)}>
                        {stages.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                      <button className="btn-icon h-8 w-8" disabled={i === stages.length - 1} onClick={() => moveTo(c, stages[i + 1]!)} aria-label={`Move ${c.name} forward to ${stages[i + 1]?.name ?? ''}`}>
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="panel mt-2 p-4" aria-labelledby="recent">
        <h2 id="recent" className="mb-2 text-lg font-bold">
          Recent activity
        </h2>
        <ol className="space-y-1 text-sm">
          {state.activities.slice(0, 12).map((a) => {
            const c = state.creators.find((x) => x.id === a.creatorId);
            return (
              <li key={a.id}>
                <span className="text-black/50">{new Date(a.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: state.settings.timezone })}</span> ·{' '}
                {c ? <strong>{c.name}</strong> : null} {a.summary}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
