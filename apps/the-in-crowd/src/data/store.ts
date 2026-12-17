/**
 * ClubStore — owner-scoped application state with a pluggable persistence adapter.
 *
 * The default adapter is the LOCAL DEMO ADAPTER: data lives in this browser's
 * localStorage under a key namespaced by ownerId, so two owners never share
 * state. A Supabase adapter (see ./supabase.ts and /supabase/migrations) is the
 * production path; RLS enforces the same owner isolation server-side.
 */
import { DEFAULT_TZ, isValidTimeZone } from '@/lib/time';
import { nowIso, secureToken, uid } from '@/lib/id';
import { buildDemoState, emptyState } from './demo';
import type {
  Activity,
  Board,
  BoardItem,
  CalendarEvent,
  ClubState,
  ContentOpportunity,
  Creator,
  ID,
  Invitation,
  PipelineStage,
  Settings,
  ShareableField,
  Sticker,
  Task,
  Template,
  Thread,
  Message,
  Trade,
} from './types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements KeyValueStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

export const storageKey = (ownerId: string) => `incrowd:v1:${ownerId}`;

type Listener = () => void;
type NewEvent = Omit<CalendarEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
type NewCreator = Omit<Creator, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export class ClubStore {
  private state: ClubState;
  private listeners = new Set<Listener>();
  private persistError: string | null = null;

  constructor(
    readonly ownerId: ID,
    private storage: KeyValueStorage,
    defaultTz: string = DEFAULT_TZ,
    seed: 'demo' | 'empty' = 'demo',
  ) {
    const tz = isValidTimeZone(defaultTz) ? defaultTz : DEFAULT_TZ;
    const loaded = this.load();
    this.state = loaded ?? (seed === 'demo' ? buildDemoState(ownerId, tz) : emptyState(ownerId, tz));
    if (!loaded) this.persist();
  }

  // ---------- core ----------
  getState = (): ClubState => this.state;
  getPersistError = () => this.persistError;

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private load(): ClubState | null {
    try {
      const raw = this.storage.getItem(storageKey(this.ownerId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ClubState;
      if (parsed.version !== 1 || parsed.ownerId !== this.ownerId) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private persist() {
    try {
      this.storage.setItem(storageKey(this.ownerId), JSON.stringify(this.state));
      this.persistError = null;
    } catch (e) {
      this.persistError = e instanceof Error ? e.message : 'Could not save (storage full?)';
    }
  }

  private set(fn: (s: ClubState) => ClubState) {
    this.state = fn(this.state);
    this.persist();
    this.listeners.forEach((l) => l());
  }

  private log(s: ClubState, a: Omit<Activity, 'id' | 'ownerId' | 'at'>): Activity[] {
    return [{ ...a, id: uid('act'), ownerId: this.ownerId, at: nowIso() }, ...s.activities].slice(0, 500);
  }

  // ---------- data management ----------
  resetDemo() {
    this.set(() => buildDemoState(this.ownerId, this.state.settings.timezone));
  }
  clearAll() {
    this.set(() => emptyState(this.ownerId, this.state.settings.timezone));
  }
  exportJSON(): string {
    return JSON.stringify(this.state, null, 2);
  }
  importJSON(json: string) {
    const parsed = JSON.parse(json) as ClubState;
    if (parsed.version !== 1 || !Array.isArray(parsed.events)) throw new Error('Not an In Crowd export file.');
    // Re-scope everything to the current owner: imported data never keeps a foreign owner.
    const own = <T extends { ownerId: ID }>(xs: T[] = []) => xs.map((x) => ({ ...x, ownerId: this.ownerId }));
    this.set(() => ({
      ...emptyState(this.ownerId, parsed.settings?.timezone ?? DEFAULT_TZ),
      ...parsed,
      ownerId: this.ownerId,
      settings: { ...parsed.settings, ownerId: this.ownerId },
      events: own(parsed.events),
      stickers: own(parsed.stickers),
      creators: own(parsed.creators),
      privateNotes: own(parsed.privateNotes),
      stages: own(parsed.stages),
      activities: own(parsed.activities),
      tasks: own(parsed.tasks),
      trades: own(parsed.trades),
      threads: own(parsed.threads),
      templates: own(parsed.templates),
      invitations: own(parsed.invitations),
      boards: own(parsed.boards),
      content: own(parsed.content),
      syncLogs: own(parsed.syncLogs),
    }));
  }

  updateSettings(patch: Partial<Settings>) {
    if (patch.timezone && !isValidTimeZone(patch.timezone)) throw new Error(`Unknown timezone: ${patch.timezone}`);
    this.set((s) => ({ ...s, settings: { ...s.settings, ...patch, ownerId: this.ownerId } }));
  }

  markReminderFired(key: string) {
    this.set((s) => ({ ...s, settings: { ...s.settings, firedReminders: [...s.settings.firedReminders, key].slice(-300) } }));
  }

  // ---------- events ----------
  addEvent(input: NewEvent): CalendarEvent {
    validateEvent(input);
    const ts = nowIso();
    const ev: CalendarEvent = { ...normalizeStatus(input), id: uid('evt'), ownerId: this.ownerId, createdAt: ts, updatedAt: ts };
    this.set((s) => ({
      ...s,
      events: [...s.events, ev],
      activities: ev.creatorId ? this.log(s, { creatorId: ev.creatorId, kind: 'event', summary: `Added “${ev.title}” to the calendar` }) : s.activities,
    }));
    return ev;
  }

  updateEvent(id: ID, patch: Partial<NewEvent>) {
    this.set((s) => ({
      ...s,
      events: s.events.map((e) => {
        if (e.id !== id) return e;
        const next = normalizeStatus({ ...e, ...patch }) as CalendarEvent;
        validateEvent(next);
        return { ...next, id: e.id, ownerId: e.ownerId, updatedAt: nowIso() };
      }),
    }));
  }

  /** Shift an event (or whole recurring series) by delta ms; optionally change duration. */
  moveEvent(id: ID, deltaMs: number, newDurationMs?: number) {
    const e = this.state.events.find((x) => x.id === id);
    if (!e) return;
    const start = Date.parse(e.start) + deltaMs;
    const dur = newDurationMs ?? Date.parse(e.end) - Date.parse(e.start);
    if (dur < 15 * 60_000) return;
    this.updateEvent(id, {
      start: new Date(start).toISOString(),
      end: new Date(start + dur).toISOString(),
      exdates: e.exdates?.map((x) => new Date(Date.parse(x) + deltaMs).toISOString()),
    });
  }

  deleteEvent(id: ID) {
    this.set((s) => ({
      ...s,
      events: s.events.filter((e) => e.id !== id),
      content: s.content.map((c) => (c.eventId === id ? { ...c, eventId: undefined } : c)),
    }));
  }

  /** Remove a single occurrence from a recurring series. */
  skipOccurrence(id: ID, occurrenceStartIso: string) {
    this.set((s) => ({
      ...s,
      events: s.events.map((e) => (e.id === id ? { ...e, exdates: [...(e.exdates ?? []), occurrenceStartIso], updatedAt: nowIso() } : e)),
    }));
  }

  // ---------- stickers (decorative; never touch events) ----------
  addSticker(input: Omit<Sticker, 'id' | 'ownerId' | 'createdAt'>): Sticker {
    const st: Sticker = { ...input, x: clamp01(input.x), y: clamp01(input.y), id: uid('stk'), ownerId: this.ownerId, createdAt: nowIso() };
    this.set((s) => ({ ...s, stickers: [...s.stickers, st] }));
    return st;
  }
  updateSticker(id: ID, patch: Partial<Pick<Sticker, 'x' | 'y' | 'rotation' | 'scale' | 'kind'>>) {
    this.set((s) => ({
      ...s,
      stickers: s.stickers.map((x) =>
        x.id === id ? { ...x, ...patch, x: clamp01(patch.x ?? x.x), y: clamp01(patch.y ?? x.y) } : x,
      ),
    }));
  }
  removeSticker(id: ID) {
    this.set((s) => ({ ...s, stickers: s.stickers.filter((x) => x.id !== id) }));
  }

  // ---------- creators ----------
  addCreator(input: Partial<NewCreator> & { name: string }): Creator {
    if (!input.name.trim()) throw new Error('Name is required');
    const ts = nowIso();
    const c: Creator = {
      category: 'Other',
      specialties: [],
      portfolio: [],
      tags: [],
      favorite: false,
      priority: 'medium',
      avatarColor: pickColor(input.name),
      // Skip keys explicitly set to undefined so they don't wipe the defaults above.
      ...(Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as typeof input),
      stageId: input.stageId ?? this.state.stages[0]?.id ?? '',
      name: input.name.trim(),
      id: uid('cr'),
      ownerId: this.ownerId,
      createdAt: ts,
      updatedAt: ts,
    };
    this.set((s) => ({ ...s, creators: [c, ...s.creators], activities: this.log(s, { creatorId: c.id, kind: 'created', summary: `Saved ${c.name} to The Girls` }) }));
    return c;
  }

  updateCreator(id: ID, patch: Partial<NewCreator>) {
    this.set((s) => ({ ...s, creators: s.creators.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: nowIso() } : c)) }));
  }

  deleteCreator(id: ID) {
    this.set((s) => ({
      ...s,
      creators: s.creators.filter((c) => c.id !== id),
      privateNotes: s.privateNotes.filter((n) => n.creatorId !== id),
      events: s.events.map((e) => (e.creatorId === id ? { ...e, creatorId: undefined } : e)),
      tasks: s.tasks.map((t) => (t.creatorId === id ? { ...t, creatorId: undefined } : t)),
      threads: s.threads.filter((t) => t.creatorId !== id),
      invitations: s.invitations.filter((i) => i.creatorId !== id),
      trades: s.trades.filter((t) => t.creatorId !== id),
    }));
  }

  setPrivateNote(creatorId: ID, body: string) {
    this.set((s) => {
      const existing = s.privateNotes.find((n) => n.creatorId === creatorId);
      const privateNotes = existing
        ? s.privateNotes.map((n) => (n.creatorId === creatorId ? { ...n, body, updatedAt: nowIso() } : n))
        : [...s.privateNotes, { id: uid('pn'), ownerId: this.ownerId, creatorId, body, updatedAt: nowIso() }];
      return { ...s, privateNotes };
    });
  }

  moveCreatorToStage(creatorId: ID, stageId: ID) {
    const stage = this.state.stages.find((x) => x.id === stageId);
    const c = this.state.creators.find((x) => x.id === creatorId);
    if (!stage || !c || c.stageId === stageId) return;
    this.set((s) => ({
      ...s,
      creators: s.creators.map((x) => (x.id === creatorId ? { ...x, stageId, lastContact: x.lastContact, updatedAt: nowIso() } : x)),
      activities: this.log(s, { creatorId, kind: 'stage_change', summary: `Moved to ${stage.name}` }),
    }));
  }

  logActivity(creatorId: ID | undefined, kind: Activity['kind'], summary: string) {
    this.set((s) => ({ ...s, activities: this.log(s, { creatorId, kind, summary }) }));
  }

  // ---------- pipeline stages ----------
  addStage(name: string): PipelineStage {
    const st: PipelineStage = { id: uid('stg'), ownerId: this.ownerId, name: name.trim() || 'New stage', position: this.state.stages.length, color: '#F7CFE0' };
    this.set((s) => ({ ...s, stages: [...s.stages, st] }));
    return st;
  }
  renameStage(id: ID, name: string) {
    if (!name.trim()) return;
    this.set((s) => ({ ...s, stages: s.stages.map((x) => (x.id === id ? { ...x, name: name.trim() } : x)) }));
  }
  moveStage(id: ID, dir: -1 | 1) {
    this.set((s) => {
      const sorted = [...s.stages].sort((a, b) => a.position - b.position);
      const i = sorted.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= sorted.length) return s;
      const a = sorted[i]!;
      const b = sorted[j]!;
      sorted[i] = b;
      sorted[j] = a;
      return { ...s, stages: sorted.map((x, k) => ({ ...x, position: k })) };
    });
  }
  deleteStage(id: ID): boolean {
    if (this.state.creators.some((c) => c.stageId === id) || this.state.stages.length <= 1) return false;
    this.set((s) => ({ ...s, stages: s.stages.filter((x) => x.id !== id).map((x, k) => ({ ...x, position: k })) }));
    return true;
  }

  // ---------- tasks ----------
  addTask(title: string, extra: Partial<Task> = {}): Task {
    const t: Task = { done: false, ...extra, title: title.trim(), id: uid('tsk'), ownerId: this.ownerId, createdAt: nowIso() };
    if (!t.title) throw new Error('Task needs a title');
    this.set((s) => ({ ...s, tasks: [...s.tasks, t] }));
    return t;
  }
  updateTask(id: ID, patch: Partial<Task>) {
    this.set((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch, id: t.id, ownerId: t.ownerId } : t)) }));
  }
  deleteTask(id: ID) {
    this.set((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
  }

  // ---------- trades ----------
  addTrade(input: Omit<Trade, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Trade {
    const ts = nowIso();
    const t: Trade = { ...input, id: uid('trd'), ownerId: this.ownerId, createdAt: ts, updatedAt: ts };
    this.set((s) => ({ ...s, trades: [t, ...s.trades], activities: this.log(s, { creatorId: t.creatorId, kind: 'trade', summary: `Trade proposed: ${t.iProvide} ↔ ${t.iReceive}` }) }));
    return t;
  }
  updateTrade(id: ID, patch: Partial<Trade>) {
    this.set((s) => ({
      ...s,
      trades: s.trades.map((t) => (t.id === id ? { ...t, ...patch, id: t.id, ownerId: t.ownerId, updatedAt: nowIso() } : t)),
    }));
  }
  deleteTrade(id: ID) {
    this.set((s) => ({ ...s, trades: s.trades.filter((t) => t.id !== id), invitations: s.invitations.filter((i) => i.tradeId !== id) }));
  }

  // ---------- conversations ----------
  addThread(creatorId: ID, channel: Thread['channel'], subject: string): Thread {
    const t: Thread = { id: uid('thr'), ownerId: this.ownerId, creatorId, channel, subject: subject || 'New thread', messages: [], unread: 0, updatedAt: nowIso() };
    this.set((s) => ({ ...s, threads: [t, ...s.threads] }));
    return t;
  }
  logMessage(threadId: ID, direction: Message['direction'], body: string) {
    if (!body.trim()) return;
    const thread = this.state.threads.find((t) => t.id === threadId);
    this.set((s) => ({
      ...s,
      threads: s.threads.map((t) =>
        t.id === threadId
          ? { ...t, updatedAt: nowIso(), messages: [...t.messages, { id: uid('msg'), direction, body: body.trim(), at: nowIso(), loggedManually: true }] }
          : t,
      ),
      activities: thread
        ? this.log(s, { creatorId: thread.creatorId, kind: 'message', summary: `${direction === 'received' ? 'Logged reply' : direction === 'sent' ? 'Logged sent message' : 'Added note'} (${thread.channel})` })
        : s.activities,
      creators:
        thread && direction !== 'note'
          ? s.creators.map((c) => (c.id === thread.creatorId ? { ...c, lastContact: new Date().toISOString().slice(0, 10) } : c))
          : s.creators,
    }));
  }
  markThreadRead(threadId: ID) {
    this.set((s) => ({ ...s, threads: s.threads.map((t) => (t.id === threadId ? { ...t, unread: 0 } : t)) }));
  }
  saveTemplate(t: Partial<Template> & { name: string; body: string }) {
    this.set((s) => {
      if (t.id && s.templates.some((x) => x.id === t.id))
        return { ...s, templates: s.templates.map((x) => (x.id === t.id ? { ...x, name: t.name, body: t.body } : x)) };
      return { ...s, templates: [...s.templates, { id: uid('tpl'), ownerId: this.ownerId, name: t.name, body: t.body }] };
    });
  }
  deleteTemplate(id: ID) {
    this.set((s) => ({ ...s, templates: s.templates.filter((t) => t.id !== id) }));
  }

  // ---------- invitations (The Guest List) ----------
  createInvitation(creatorId: ID, opts: { tradeId?: ID | undefined; sharedFields: ShareableField[]; message?: string | undefined; days?: number | undefined }): Invitation {
    const inv: Invitation = {
      id: uid('inv'),
      ownerId: this.ownerId,
      creatorId,
      tradeId: opts.tradeId,
      token: secureToken(),
      sharedFields: opts.sharedFields,
      message: opts.message,
      expiresAt: new Date(Date.now() + (opts.days ?? 7) * 86_400_000).toISOString(),
      status: 'sent',
      createdAt: nowIso(),
    };
    this.set((s) => ({ ...s, invitations: [inv, ...s.invitations] }));
    return inv;
  }
  setInvitationStatus(id: ID, status: Invitation['status']) {
    this.set((s) => ({ ...s, invitations: s.invitations.map((i) => (i.id === id ? { ...i, status } : i)) }));
  }

  // ---------- lookbook ----------
  addBoard(name: string): Board {
    const b: Board = { id: uid('brd'), ownerId: this.ownerId, name: name.trim() || 'New board', items: [], createdAt: nowIso() };
    this.set((s) => ({ ...s, boards: [...s.boards, b] }));
    return b;
  }
  renameBoard(id: ID, name: string) {
    this.set((s) => ({ ...s, boards: s.boards.map((b) => (b.id === id ? { ...b, name } : b)) }));
  }
  deleteBoard(id: ID) {
    this.set((s) => ({ ...s, boards: s.boards.filter((b) => b.id !== id) }));
  }
  addBoardItem(boardId: ID, item: Omit<BoardItem, 'id'>) {
    if (item.kind === 'link' && item.url && !isHttpUrl(item.url)) throw new Error('Links must start with http(s)://');
    this.set((s) => ({ ...s, boards: s.boards.map((b) => (b.id === boardId ? { ...b, items: [...b.items, { ...item, id: uid('bi') }] } : b)) }));
  }
  updateBoardItem(boardId: ID, itemId: ID, patch: Partial<BoardItem>) {
    this.set((s) => ({
      ...s,
      boards: s.boards.map((b) => (b.id === boardId ? { ...b, items: b.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) } : b)),
    }));
  }
  removeBoardItem(boardId: ID, itemId: ID) {
    this.set((s) => ({ ...s, boards: s.boards.map((b) => (b.id === boardId ? { ...b, items: b.items.filter((i) => i.id !== itemId) } : b)) }));
  }

  // ---------- content opportunities ----------
  addContent(input: Omit<ContentOpportunity, 'id' | 'ownerId' | 'createdAt'>): ContentOpportunity {
    const c: ContentOpportunity = { ...input, id: uid('cnt'), ownerId: this.ownerId, createdAt: nowIso() };
    this.set((s) => ({ ...s, content: [...s.content, c] }));
    return c;
  }
  updateContent(id: ID, patch: Partial<ContentOpportunity>) {
    this.set((s) => ({ ...s, content: s.content.map((c) => (c.id === id ? { ...c, ...patch, id: c.id, ownerId: c.ownerId } : c)) }));
  }
  deleteContent(id: ID) {
    this.set((s) => ({ ...s, content: s.content.filter((c) => c.id !== id) }));
  }
}

// ---------- helpers ----------
function clamp01(n: number) {
  return Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0.5));
}

export function isHttpUrl(u: string): boolean {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateEvent(e: Pick<CalendarEvent, 'title' | 'start' | 'end'>) {
  if (!e.title?.trim()) throw new Error('Give the appointment a name');
  const s = Date.parse(e.start);
  const en = Date.parse(e.end);
  if (!Number.isFinite(s) || !Number.isFinite(en)) throw new Error('Invalid date/time');
  if (en <= s) throw new Error('End must be after start');
}

/** External bookings stay tentative until the user records a confirmation. */
export function normalizeStatus<T extends Pick<CalendarEvent, 'status' | 'bookingSource' | 'confirmationReceived'>>(e: T): T {
  if (e.bookingSource === 'external' && e.status === 'confirmed' && !e.confirmationReceived) return { ...e, status: 'tentative' };
  return e;
}

const PALETTE = ['#F49AC2', '#C9BAF5', '#DDF477', '#FFD9C2', '#F7B7D2', '#E3DAFB', '#ECF9B5', '#FBC0B2'];
export function pickColor(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length] ?? '#F49AC2';
}
