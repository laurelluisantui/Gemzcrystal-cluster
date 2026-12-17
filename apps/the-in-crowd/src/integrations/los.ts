/**
 * L·OS (Laurel Operating System) adapter — TYPED CONTRACT ONLY, NOT CONNECTED.
 *
 * The existing L·OS interface has not been inspected from this repository
 * (it was not accessible to this build). Nothing here calls L·OS. When access
 * is approved, implement `LosTransport` against the real API without changing
 * L·OS itself, and keep payloads idempotent via `idempotencyKey`.
 */
import type { ConnectionState, IntegrationAdapter, SyncResult } from './types';

export type LosContainer = 'body_health' | 'social_community' | 'money_stability' | 'creation_expression' | 'brand_publishing';

export type LosItem =
  | { kind: 'appointment'; container: 'body_health' | 'social_community'; title: string; start: string; end: string; confirmed: boolean }
  | { kind: 'maintenance'; container: 'body_health'; title: string; dueDate: string; intervalDays: number }
  | { kind: 'task'; container: 'social_community'; title: string; dueDate?: string; done: boolean }
  | { kind: 'spending'; container: 'money_stability'; amountUsd: number; date: string; category: string; note?: string }
  | { kind: 'content'; container: 'creation_expression' | 'brand_publishing'; title: string; dueDate?: string; status: string }
  | { kind: 'trade_obligation'; container: 'social_community'; title: string; owedBy: 'me' | 'them'; dueDate?: string };

export interface LosEnvelope {
  externalId: string; // stable In Crowd id
  idempotencyKey: string; // `${externalId}:${updatedAt}`
  source: 'the-in-crowd';
  updatedAt: string;
  item: LosItem;
}

export interface LosTransport {
  send(batch: LosEnvelope[]): Promise<SyncResult[]>;
}

export class LosAdapter implements IntegrationAdapter<LosEnvelope> {
  readonly id = 'los';
  readonly label = 'L·OS';
  constructor(private transport?: LosTransport) {}
  state(): ConnectionState {
    return this.transport
      ? { status: 'connected', account: 'L·OS' }
      : { status: 'not_connected', reason: 'L·OS interface not yet inspected or approved. Typed adapter only.' };
  }
  async push(items: LosEnvelope[]): Promise<SyncResult[]> {
    if (!this.transport) return items.map((i) => ({ externalId: i.externalId, ok: false, skipped: 'not_connected' as const }));
    return this.transport.send(items);
  }
}

/** Only real spending (cost on confirmed/completed appointments) is ever mapped to money_stability. */
export function spendingEnvelope(eventId: string, amountUsd: number, date: string, category: string, updatedAt: string): LosEnvelope {
  return {
    externalId: `spend:${eventId}`,
    idempotencyKey: `spend:${eventId}:${updatedAt}`,
    source: 'the-in-crowd',
    updatedAt,
    item: { kind: 'spending', container: 'money_stability', amountUsd, date, category },
  };
}
