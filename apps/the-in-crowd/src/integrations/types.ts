export type ConnectionState =
  | { status: 'not_connected'; reason: string }
  | { status: 'connected'; account: string; lastSyncAt?: string }
  | { status: 'error'; message: string };

export interface IntegrationAdapter<TPayload> {
  readonly id: string;
  readonly label: string;
  /** Honest, current state. Never reports "connected" without a real credential. */
  state(): ConnectionState;
  /** Push items; resolves with per-item results. Must be idempotent by externalId. */
  push(items: TPayload[]): Promise<SyncResult[]>;
}

export interface SyncResult {
  externalId: string;
  ok: boolean;
  remoteId?: string;
  skipped?: 'duplicate' | 'not_connected';
  error?: string;
}
