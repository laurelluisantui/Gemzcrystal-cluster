import { ClubStore, MemoryStorage, storageKey } from './store';
import { resolveGuestView, computeInsights, parseSocialUrl, tradeBalance } from './selectors';
import { zonedToUtc } from '@/lib/time';

const TZ = 'America/Chicago';
const iso = (d: string, h: number) => new Date(zonedToUtc(d, h * 60, TZ)).toISOString();
const newEvent = (title = 'Nail appt') => ({
  title,
  category: 'service' as const,
  allDay: false,
  start: iso('2026-12-16', 9),
  end: iso('2026-12-16', 10),
  status: 'confirmed' as const,
  bookingSource: 'internal' as const,
  reminders: [60],
  images: [],
});

describe('ClubStore events CRUD', () => {
  it('creates, edits, moves, resizes and deletes events', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'empty');
    const e = s.addEvent(newEvent());
    expect(s.getState().events).toHaveLength(1);
    s.updateEvent(e.id, { title: 'Gel-X fill' });
    expect(s.getState().events[0]!.title).toBe('Gel-X fill');
    s.moveEvent(e.id, 30 * 60_000);
    expect(s.getState().events[0]!.start).toBe(iso('2026-12-16', 9.5));
    s.moveEvent(e.id, 0, 90 * 60_000);
    expect(s.getState().events[0]!.end).toBe(iso('2026-12-16', 11));
    s.deleteEvent(e.id);
    expect(s.getState().events).toHaveLength(0);
  });
  it('rejects invalid events', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'empty');
    expect(() => s.addEvent({ ...newEvent(), title: ' ' })).toThrow();
    expect(() => s.addEvent({ ...newEvent(), end: iso('2026-12-16', 8) })).toThrow(/after start/);
  });
  it('keeps external bookings tentative until confirmation is recorded', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'empty');
    const e = s.addEvent({ ...newEvent(), bookingSource: 'external', status: 'confirmed' });
    expect(e.status).toBe('tentative');
    s.updateEvent(e.id, { status: 'confirmed', confirmationReceived: true });
    expect(s.getState().events[0]!.status).toBe('confirmed');
  });
});

describe('stickers are separate from appointments', () => {
  it('moving/deleting stickers never changes events, and persists', () => {
    const storage = new MemoryStorage();
    const s = new ClubStore('me', storage, TZ, 'empty');
    const e = s.addEvent(newEvent());
    const before = JSON.stringify(s.getState().events);
    const st = s.addSticker({ kind: 'crown', weekStart: '2026-12-14', x: 0.5, y: 0.5, rotation: 0, scale: 1 });
    s.updateSticker(st.id, { x: 2, y: -1 }); // clamped
    expect(s.getState().stickers[0]).toMatchObject({ x: 1, y: 0 });
    expect(JSON.stringify(s.getState().events)).toBe(before);
    // reload from storage
    const s2 = new ClubStore('me', storage, TZ, 'empty');
    expect(s2.getState().stickers).toHaveLength(1);
    s2.removeSticker(st.id);
    expect(s2.getState().events.map((x) => x.id)).toEqual([e.id]);
  });
});

describe('owner data isolation', () => {
  it('namespaces storage per owner', () => {
    const storage = new MemoryStorage();
    const a = new ClubStore('owner-a', storage, TZ, 'empty');
    const b = new ClubStore('owner-b', storage, TZ, 'empty');
    a.addEvent(newEvent('A only'));
    expect(b.getState().events).toHaveLength(0);
    expect(storage.getItem(storageKey('owner-a'))).toContain('A only');
    expect(storage.getItem(storageKey('owner-b'))).not.toContain('A only');
  });
  it('import re-scopes all records to the importing owner', () => {
    const a = new ClubStore('owner-a', new MemoryStorage(), TZ, 'demo');
    const b = new ClubStore('owner-b', new MemoryStorage(), TZ, 'empty');
    b.importJSON(a.exportJSON());
    const st = b.getState();
    expect(st.ownerId).toBe('owner-b');
    expect([...st.events, ...st.creators, ...st.privateNotes, ...st.stickers].every((x) => x.ownerId === 'owner-b')).toBe(true);
  });
});

describe('pipeline', () => {
  it('moves creators between stages and logs activity; protects non-empty stages', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'empty');
    const c = s.addCreator({ name: 'Test Artist' });
    const target = s.getState().stages[3]!;
    s.moveCreatorToStage(c.id, target.id);
    expect(s.getState().creators[0]!.stageId).toBe(target.id);
    expect(s.getState().activities[0]!.summary).toBe(`Moved to ${target.name}`);
    expect(s.deleteStage(target.id)).toBe(false);
    const extra = s.addStage('VIP');
    expect(s.deleteStage(extra.id)).toBe(true);
    s.renameStage(target.id, 'Reached out');
    expect(s.getState().stages.find((x) => x.id === target.id)?.name).toBe('Reached out');
  });
});

describe('guest invitations', () => {
  it('shares only selected fields and never private notes or contacts', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'demo');
    const trade = s.getState().trades[0]!;
    const creator = s.getState().creators.find((c) => c.id === trade.creatorId)!;
    s.updateCreator(creator.id, { email: 'secret@example.com', phone: '555-0100' });
    s.setPrivateNote(creator.id, 'TOP SECRET NOTE');
    const inv = s.createInvitation(creator.id, { tradeId: trade.id, sharedFields: ['trade_terms'] });
    const res = resolveGuestView(s.getState(), inv.token);
    expect(res.ok).toBe(true);
    const json = JSON.stringify(res);
    expect(json).not.toContain('TOP SECRET NOTE');
    expect(json).not.toContain('secret@example.com');
    expect(json).not.toContain('555-0100');
    if (res.ok) {
      expect(res.view.guestFirstName).toBeUndefined();
      expect(res.view.trade?.proposedDates).toBeUndefined();
      expect(res.view.trade?.youReceive).toBe(trade.iProvide); // perspective flipped
    }
    expect(inv.token).toMatch(/^[0-9a-f]{64}$/);
  });
  it('rejects expired, revoked and unknown tokens', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'demo');
    const c = s.getState().creators[0]!;
    const inv = s.createInvitation(c.id, { sharedFields: ['name'], days: 1 });
    expect(resolveGuestView(s.getState(), inv.token, new Date(Date.now() + 2 * 86_400_000))).toEqual({ ok: false, reason: 'expired' });
    s.setInvitationStatus(inv.id, 'revoked');
    expect(resolveGuestView(s.getState(), inv.token)).toEqual({ ok: false, reason: 'revoked' });
    expect(resolveGuestView(s.getState(), 'nope')).toEqual({ ok: false, reason: 'not_found' });
  });
});

describe('trades & insights', () => {
  it('tracks obligations independently and never counts trade value as spend', () => {
    const s = new ClubStore('me', new MemoryStorage(), TZ, 'empty');
    const c = s.addCreator({ name: 'Hair Pro' });
    const t = s.addTrade({
      creatorId: c.id, iProvide: 'Lashes', iProvideValue: 175, iReceive: 'Hair', iReceiveValue: 200,
      cashDifference: 25, cashPaidBy: 'me', proposedDates: [], status: 'agreed',
      deliverables: [{ id: 'd', title: 'Reel', owedBy: 'them', done: false }], myFulfilled: true, theirFulfilled: false,
    });
    const b = tradeBalance(t);
    expect(b).toMatchObject({ openMine: 0, openTheirs: 2, cashOut: 25, fullyDone: false });
    const now = new Date(zonedToUtc('2026-12-16', 12 * 60, TZ));
    s.addEvent({ ...newEvent(), cost: 85 });
    s.addEvent({ ...newEvent('Tentative'), cost: 500, status: 'tentative' });
    const ins = computeInsights(s.getState(), now);
    expect(ins.monthSpend).toBe(85);
    expect(ins.tradeValueReceived).toBe(0); // not completed yet
    s.updateTrade(t.id, { status: 'completed' });
    expect(computeInsights(s.getState(), now).tradeValueReceived).toBe(200);
    expect(computeInsights(s.getState(), now).monthSpend).toBe(85);
  });
});

describe('social URL parsing (no scraping)', () => {
  it('extracts handles from pasted links', () => {
    expect(parseSocialUrl('https://www.instagram.com/lash.demo/?hl=en')).toMatchObject({ platform: 'instagram', handle: 'lash.demo' });
    expect(parseSocialUrl('https://www.instagram.com/p/ABC123/')).toMatchObject({ platform: 'instagram', handle: undefined });
    expect(parseSocialUrl('tiktok.com/@brows.demo/video/123')).toMatchObject({ platform: 'tiktok', handle: 'brows.demo' });
    expect(parseSocialUrl('@nails.demo')).toMatchObject({ handle: 'nails.demo' });
    expect(parseSocialUrl('')).toBeNull();
  });
});
