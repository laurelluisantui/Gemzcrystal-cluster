import { useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { Sticker as StickerIcon, X } from 'lucide-react';
import { useClub, useStore } from '@/data/ClubProvider';
import type { Sticker } from '@/data/types';
import { STICKER_KINDS, STICKER_LABELS, StickerArt } from '@/components/art/StickerArt';
import type { DateKey } from '@/lib/time';
import { useToast } from '@/components/ui/primitives';

/**
 * Decorative stickers pinned to a calendar week "page". They live in their own
 * collection and never read or write appointment data.
 */
export function StickerLayer({ weekStart }: { weekStart: DateKey }) {
  const state = useClub();
  const store = useStore();
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; sx: number; sy: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const stickers = state.stickers.filter((s) => s.weekStart === weekStart);

  function down(e: RPointerEvent, s: Sticker) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelected(s.id);
    setDrag({ id: s.id, dx: 0, dy: 0, sx: e.clientX, sy: e.clientY });
  }
  function move(e: RPointerEvent) {
    if (!drag) return;
    setDrag({ ...drag, dx: e.clientX - drag.sx, dy: e.clientY - drag.sy });
  }
  function up(s: Sticker) {
    if (!drag || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (Math.abs(drag.dx) + Math.abs(drag.dy) > 2) store.updateSticker(s.id, { x: s.x + drag.dx / r.width, y: s.y + drag.dy / r.height });
    setDrag(null);
  }
  function key(e: KeyboardEvent, s: Sticker) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const map: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (map[e.key]) {
      e.preventDefault();
      store.updateSticker(s.id, { x: s.x + map[e.key][0], y: s.y + map[e.key][1] });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove(s);
    } else if (e.key.toLowerCase() === 'r') {
      store.updateSticker(s.id, { rotation: (s.rotation + 15) % 360 });
    } else if (e.key === '+' || e.key === '=') {
      store.updateSticker(s.id, { scale: Math.min(2, s.scale + 0.1) });
    } else if (e.key === '-') {
      store.updateSticker(s.id, { scale: Math.max(0.5, s.scale - 0.1) });
    } else if (e.key === 'Escape') setSelected(null);
  }
  function remove(s: Sticker) {
    store.removeSticker(s.id);
    setSelected(null);
    toast(`${STICKER_LABELS[s.kind]} sticker removed`, 'info', {
      label: 'Undo',
      run: () => store.addSticker({ kind: s.kind, weekStart: s.weekStart, x: s.x, y: s.y, rotation: s.rotation, scale: s.scale }),
    });
  }

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-30" aria-label="Decorative stickers" role="group">
      {stickers.map((s) => {
        const d = drag?.id === s.id ? drag : null;
        return (
          <div
            key={s.id}
            role="img"
            tabIndex={0}
            aria-label={`${STICKER_LABELS[s.kind]} sticker (decorative). Arrow keys move, R rotates, plus and minus resize, Delete removes.`}
            data-testid="sticker"
            onPointerDown={(e) => down(e, s)}
            onPointerMove={move}
            onPointerUp={() => up(s)}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => key(e, s)}
            onFocus={() => setSelected(s.id)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setSelected((x) => (x === s.id ? null : x));
            }}
            className={`pointer-events-auto absolute cursor-grab touch-none rounded-xl p-1 drop-shadow-md ${selected === s.id ? 'ring-2 ring-pink-hot ring-offset-2' : ''}`}
            style={{
              left: `${s.x * 100}%`,
              top: `${s.y * 100}%`,
              transform: `translate(calc(-50% + ${d?.dx ?? 0}px), calc(-50% + ${d?.dy ?? 0}px)) rotate(${s.rotation}deg) scale(${s.scale})`,
            }}
          >
            <StickerArt kind={s.kind} size={52} />
            {selected === s.id && (
              <button
                className="absolute -right-3 -top-3 rounded-full bg-ink p-1 text-white"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => remove(s)}
                aria-label={`Remove ${STICKER_LABELS[s.kind]} sticker`}
              >
                <X size={12} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function StickerTray({ weekStart, compact = false }: { weekStart: DateKey; compact?: boolean }) {
  const store = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button className={compact ? 'btn-icon bg-white ring-1 ring-black/10' : 'btn-soft'} aria-expanded={open} aria-controls="sticker-tray" onClick={() => setOpen((o) => !o)} aria-label="Sticker tray">
        <StickerIcon size={18} aria-hidden="true" />
        {!compact && 'Stickers'}
      </button>
      {open && (
        <div id="sticker-tray" className="absolute right-0 top-12 z-50 w-[272px] rounded-2xl bg-white p-3 shadow-pop ring-1 ring-black/10" role="dialog" aria-label="Add a sticker">
          <p className="mb-2 text-xs font-semibold text-black/60">Tap a sticker to pin it to this week. Stickers are decorative — they never change appointments.</p>
          <div className="grid grid-cols-4 gap-2">
            {STICKER_KINDS.map((k) => (
              <button
                key={k}
                className="flex aspect-square items-center justify-center rounded-xl bg-blush hover:bg-pink-soft"
                aria-label={`Add ${STICKER_LABELS[k]} sticker`}
                onClick={() => {
                  store.addSticker({ kind: k, weekStart, x: 0.3 + Math.random() * 0.4, y: 0.3 + Math.random() * 0.4, rotation: Math.round(Math.random() * 30 - 15), scale: 1 });
                  toast(`${STICKER_LABELS[k]} sticker added — drag it anywhere`);
                  setOpen(false);
                }}
              >
                <StickerArt kind={k} size={40} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
