# L·OS integration

**Status: not connected.** The L·OS repository and API were not reachable from this build, and nothing in L·OS was modified.

`src/integrations/los.ts` defines the contract:

- `LosEnvelope { externalId, idempotencyKey, source: 'the-in-crowd', updatedAt, item }`
- Item kinds and their containers:
  - `appointment` → Body & Health / Social & Community
  - `maintenance` → Body & Health
  - `task` and `trade_obligation` → Social & Community
  - `spending` → Money & Stability (**actual cash only**)
  - `content` → Creation & Expression / Brand & Publishing
- `LosAdapter` reports `not_connected` until a `LosTransport` is supplied.

Next steps once access is approved:
1. Inspect the L·OS auth model and ingestion API.
2. Implement `LosTransport` server-side in an Edge Function, keeping the token secret.
3. Map rows to envelopes, then push with idempotency keys and write results to `sync_logs`.
4. Make no breaking changes to L·OS.
