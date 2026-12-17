/**
 * Google Calendar adapter (client side).
 *
 * Live sync is NOT connected. The production design (see docs/ARCHITECTURE.md):
 *  - OAuth 2.0 authorization-code flow run by a Supabase Edge Function
 *    (supabase/functions/google-calendar-sync). Scope: calendar.events only
 *    (least privilege), on a dedicated "The In Crowd" calendar.
 *  - Refresh tokens are encrypted at rest server-side; the browser never sees them.
 *  - Each In Crowd event gets a stable Google event id derived from its UUID
 *    (base32hex, see stableGoogleEventId) so retries can never create duplicates.
 *  - Every run writes sync_logs rows; conflicts (both sides edited) are surfaced,
 *    never silently overwritten.
 */
import type { CalendarEvent } from '@/data/types';
import type { ConnectionState, IntegrationAdapter, SyncResult } from './types';

export interface GoogleEventPayload {
  externalId: string; // In Crowd event id
  googleEventId: string;
  summary: string;
  description?: string | undefined;
  location?: string | undefined;
  start: { dateTime?: string; date?: string; timeZone: string };
  end: { dateTime?: string; date?: string; timeZone: string };
  status: 'tentative' | 'confirmed' | 'cancelled';
}

const B32HEX = '0123456789abcdefghijklmnopqrstuv';

/** Google event ids must be base32hex chars, 5–1024 long. Deterministic → idempotent upserts. */
export function stableGoogleEventId(inCrowdId: string): string {
  const bytes = new TextEncoder().encode(`incrowd:${inCrowdId}`);
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32HEX[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32HEX[(value << (5 - bits)) & 31];
  return out.slice(0, 1024);
}

export function toGooglePayload(e: CalendarEvent, tz: string): GoogleEventPayload {
  const status = e.status === 'cancelled' ? 'cancelled' : e.status === 'tentative' ? 'tentative' : 'confirmed';
  const addOne = (k: string) => {
    const d = new Date(`${k}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  };
  return {
    externalId: e.id,
    googleEventId: e.googleEventId ?? stableGoogleEventId(e.id),
    summary: `${e.emoji ? e.emoji + ' ' : ''}${e.title}`,
    description: e.notes,
    location: e.location,
    start: e.allDay && e.startDate ? { date: e.startDate, timeZone: tz } : { dateTime: e.start, timeZone: tz },
    end: e.allDay && e.endDate ? { date: addOne(e.endDate), timeZone: tz } : { dateTime: e.end, timeZone: tz },
    status,
  };
}

export class GoogleCalendarAdapter implements IntegrationAdapter<GoogleEventPayload> {
  readonly id = 'google_calendar';
  readonly label = 'Google Calendar';
  state(): ConnectionState {
    return {
      status: 'not_connected',
      reason: 'Needs a Google OAuth client and the google-calendar-sync Edge Function deployed with server-side secrets.',
    };
  }
  async push(items: GoogleEventPayload[]): Promise<SyncResult[]> {
    return items.map((i) => ({ externalId: i.externalId, ok: false, skipped: 'not_connected' as const }));
  }
}
