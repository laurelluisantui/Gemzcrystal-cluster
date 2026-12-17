// Supabase Edge Function (Deno) — guest-proposal
// STATUS: reference implementation, NOT deployed.
// Resolves an invitation token server-side and returns ONLY the shared projection.
// Never reads creator_private_notes, contact fields, costs or calendar data.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type' };

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const { token, action } = await req.json().catch(() => ({}));
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return Response.json({ ok: false, reason: 'not_found' }, { status: 404, headers: cors });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: inv } = await admin
    .from('invitations')
    .select('id, owner_id, creator_id, trade_id, shared_fields, message, expires_at, status')
    .eq('token_hash', await sha256Hex(token))
    .maybeSingle();
  if (!inv) return Response.json({ ok: false, reason: 'not_found' }, { status: 404, headers: cors });
  if (inv.status === 'revoked') return Response.json({ ok: false, reason: 'revoked' }, { status: 410, headers: cors });
  if (Date.parse(inv.expires_at) <= Date.now()) return Response.json({ ok: false, reason: 'expired' }, { status: 410, headers: cors });

  if (action === 'accept' || action === 'decline') {
    await admin.from('invitations').update({ status: action === 'accept' ? 'accepted' : 'declined' }).eq('id', inv.id);
  } else if (inv.status === 'sent') {
    await admin.from('invitations').update({ status: 'viewed' }).eq('id', inv.id);
  }

  const f = new Set<string>(inv.shared_fields);
  const view: Record<string, unknown> = { hostName: 'Lashes Bayou · The In Crowd', expiresAt: inv.expires_at };
  if (f.has('name')) {
    const { data: c } = await admin.from('creators').select('name').eq('id', inv.creator_id).eq('owner_id', inv.owner_id).single();
    view.guestFirstName = c?.name?.split(' ')[0];
  }
  if (f.has('owner_message') && inv.message) view.message = inv.message;
  if (inv.trade_id && f.has('trade_terms')) {
    const { data: t } = await admin
      .from('trades')
      .select('i_provide, i_provide_value_cents, i_receive, i_receive_value_cents, cash_difference_cents, cash_paid_by, proposed_dates, status')
      .eq('id', inv.trade_id)
      .eq('owner_id', inv.owner_id)
      .single();
    if (t) {
      const trade: Record<string, unknown> = {
        youProvide: t.i_receive,
        youProvideValue: t.i_receive_value_cents / 100,
        youReceive: t.i_provide,
        youReceiveValue: t.i_provide_value_cents / 100,
        cashPaidBy: t.cash_paid_by === 'me' ? 'host' : t.cash_paid_by === 'them' ? 'you' : 'none',
        cashDifference: t.cash_difference_cents / 100,
        status: t.status,
      };
      if (f.has('proposed_dates')) trade.proposedDates = t.proposed_dates;
      if (f.has('deliverables')) {
        const { data: d } = await admin.from('deliverables').select('title, owed_by, due, done').eq('trade_id', inv.trade_id);
        trade.deliverables = (d ?? []).map((x) => ({ title: x.title, owedBy: x.owed_by === 'me' ? 'host' : 'you', due: x.due, done: x.done }));
      }
      view.trade = trade;
    }
  }
  return Response.json({ ok: true, view }, { headers: cors });
});
