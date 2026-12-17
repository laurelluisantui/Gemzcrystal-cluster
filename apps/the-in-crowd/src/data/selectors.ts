import { expandOccurrences } from '@/lib/calendar';
import { addDays, startOfMonth, addMonths, startOfWeek, todayKey, zonedToUtc, type DateKey } from '@/lib/time';
import type { Category, ClubState, Invitation, Trade } from './types';

// ---------------- The Guest List: shared projection ----------------

export interface GuestView {
  hostName: string;
  guestFirstName?: string | undefined;
  message?: string | undefined;
  trade?: {
    youProvide: string;
    youProvideValue: number;
    youReceive: string;
    youReceiveValue: number;
    cashNote: string;
    proposedDates?: DateKey[] | undefined;
    deliverables?: { title: string; owedBy: 'you' | 'host'; due?: DateKey | undefined; done: boolean }[] | undefined;
    status: Trade['status'];
  };
  expiresAt: string;
}

export type GuestResult = { ok: true; invitation: Invitation; view: GuestView } | { ok: false; reason: 'not_found' | 'expired' | 'revoked' };

/**
 * Build the ONLY data a collaborator may see for an invitation token.
 * Private notes, contact details, other creators, costs and calendar data are
 * never read here. In Supabase mode the same projection runs server-side
 * (supabase/functions/guest-proposal) after a hashed-token lookup.
 */
export function resolveGuestView(state: ClubState, token: string, now: Date = new Date()): GuestResult {
  const inv = state.invitations.find((i) => i.token === token);
  if (!inv) return { ok: false, reason: 'not_found' };
  if (inv.status === 'revoked') return { ok: false, reason: 'revoked' };
  if (Date.parse(inv.expiresAt) <= now.getTime()) return { ok: false, reason: 'expired' };
  const f = new Set(inv.sharedFields);
  const creator = state.creators.find((c) => c.id === inv.creatorId);
  const trade = inv.tradeId ? state.trades.find((t) => t.id === inv.tradeId) : undefined;
  const view: GuestView = {
    hostName: 'Lashes Bayou · The In Crowd',
    expiresAt: inv.expiresAt,
  };
  if (f.has('name') && creator) view.guestFirstName = creator.name.split(' ')[0];
  if (f.has('owner_message') && inv.message) view.message = inv.message;
  if (trade && f.has('trade_terms')) {
    // Perspective flips: what the host provides is what the guest receives.
    const cashNote =
      trade.cashPaidBy === 'none' || !trade.cashDifference
        ? 'Even trade — no cash difference'
        : trade.cashPaidBy === 'me'
          ? `Host adds $${trade.cashDifference} cash`
          : `You add $${trade.cashDifference} cash`;
    view.trade = {
      youProvide: trade.iReceive,
      youProvideValue: trade.iReceiveValue,
      youReceive: trade.iProvide,
      youReceiveValue: trade.iProvideValue,
      cashNote,
      status: trade.status,
    };
    if (f.has('proposed_dates')) view.trade.proposedDates = [...trade.proposedDates];
    if (f.has('deliverables'))
      view.trade.deliverables = trade.deliverables.map((d) => ({ title: d.title, owedBy: d.owedBy === 'me' ? 'host' : 'you', due: d.due, done: d.done }));
  }
  return { ok: true, invitation: inv, view };
}

// ---------------- Trades ----------------

export function tradeBalance(t: Trade) {
  const cashOut = t.cashPaidBy === 'me' ? t.cashDifference : 0;
  const cashIn = t.cashPaidBy === 'them' ? t.cashDifference : 0;
  const openMine = t.deliverables.filter((d) => d.owedBy === 'me' && !d.done).length + (t.myFulfilled ? 0 : 1);
  const openTheirs = t.deliverables.filter((d) => d.owedBy === 'them' && !d.done).length + (t.theirFulfilled ? 0 : 1);
  return { cashOut, cashIn, openMine, openTheirs, fullyDone: openMine === 0 && openTheirs === 0 };
}

// ---------------- Club Insights (all values computed from stored data) ----------------

export interface Insights {
  weekCounts: Record<Category, number> & { total: number };
  monthAppointments: number;
  monthSpend: number;
  spendByCategory: Record<Category, number>;
  tradeValueGiven: number;
  tradeValueReceived: number;
  tradeCashPaid: number;
  openObligationsMine: number;
  openObligationsTheirs: number;
  overdueFollowUps: number;
  pipelineByStage: { stage: string; count: number; color: string }[];
  creators: number;
  contentOpen: number;
}

const zeroCats = (): Record<Category, number> => ({ service: 0, collab: 0, content: 0, trade: 0, selfCare: 0, custom: 0 });

export function computeInsights(state: ClubState, now: Date = new Date()): Insights {
  const tz = state.settings.timezone;
  const today = todayKey(tz, now);
  const wk = startOfWeek(today);
  const wkFrom = zonedToUtc(wk, 0, tz);
  const wkTo = zonedToUtc(addDays(wk, 7), 0, tz);
  const mStart = startOfMonth(today);
  const mFrom = zonedToUtc(mStart, 0, tz);
  const mTo = zonedToUtc(addMonths(mStart, 1), 0, tz);
  const active = state.events.filter((e) => e.status !== 'cancelled');

  const weekOcc = expandOccurrences(active, wkFrom, wkTo, tz).filter((o) => !o.event.allDay);
  const weekCounts = { ...zeroCats(), total: weekOcc.length };
  for (const o of weekOcc) weekCounts[o.event.category]++;

  const monthOcc = expandOccurrences(active, mFrom, mTo, tz).filter((o) => !o.event.allDay);
  const spendByCategory = zeroCats();
  let monthSpend = 0;
  for (const o of monthOcc) {
    // Actual spending = cost recorded on confirmed/completed appointments. Trade values are NOT counted.
    if ((o.event.status === 'confirmed' || o.event.status === 'completed') && o.event.cost && o.event.cost > 0) {
      monthSpend += o.event.cost;
      spendByCategory[o.event.category] += o.event.cost;
    }
  }

  let tradeValueGiven = 0;
  let tradeValueReceived = 0;
  let tradeCashPaid = 0;
  let openMine = 0;
  let openTheirs = 0;
  for (const t of state.trades) {
    if (t.status === 'cancelled') continue;
    const b = tradeBalance(t);
    if (t.status === 'completed') {
      tradeValueGiven += t.iProvideValue;
      tradeValueReceived += t.iReceiveValue;
    }
    tradeCashPaid += b.cashOut;
    if (t.status !== 'completed') {
      openMine += b.openMine;
      openTheirs += b.openTheirs;
    }
  }

  const overdueFollowUps =
    state.creators.filter((c) => c.nextFollowUp && c.nextFollowUp < today).length + state.tasks.filter((t) => !t.done && t.due && t.due < today).length;

  const pipelineByStage = [...state.stages]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({ stage: s.name, color: s.color, count: state.creators.filter((c) => c.stageId === s.id).length }));

  return {
    weekCounts,
    monthAppointments: monthOcc.length,
    monthSpend,
    spendByCategory,
    tradeValueGiven,
    tradeValueReceived,
    tradeCashPaid,
    openObligationsMine: openMine,
    openObligationsTheirs: openTheirs,
    overdueFollowUps,
    pipelineByStage,
    creators: state.creators.length,
    contentOpen: state.content.filter((c) => c.status !== 'posted').length,
  };
}

// ---------------- Social links (no scraping — parse the pasted URL only) ----------------

export function parseSocialUrl(input: string): { platform: 'instagram' | 'tiktok' | 'other'; handle?: string | undefined; url: string } | null {
  const raw = input.trim();
  if (!raw) return null;
  if (/^@?[A-Za-z0-9._]{2,30}$/.test(raw) && !raw.includes('://')) return { platform: 'other', handle: raw.replace(/^@/, ''), url: raw };
  let u: URL;
  try {
    u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
  const seg = u.pathname.split('/').filter(Boolean);
  if (host === 'instagram.com' || host === 'instagr.am') {
    const reserved = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'tv']);
    const handle = seg[0] && !reserved.has(seg[0]) ? seg[0] : seg[0] === 'stories' ? seg[1] : undefined;
    return { platform: 'instagram', handle, url: u.toString() };
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const at = seg.find((s) => s.startsWith('@'));
    return { platform: 'tiktok', handle: at?.slice(1), url: u.toString() };
  }
  return { platform: 'other', url: u.toString() };
}

export function instagramUrl(handle: string) {
  return `https://www.instagram.com/${encodeURIComponent(handle)}/`;
}
export function instagramDmUrl(handle: string) {
  return `https://ig.me/m/${encodeURIComponent(handle)}`;
}
export function tiktokUrl(handle: string) {
  return `https://www.tiktok.com/@${encodeURIComponent(handle)}`;
}

export function fillTemplate(body: string, vars: Record<string, string | undefined>) {
  return body.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}
