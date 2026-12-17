# Database schema

Source of truth: `supabase/migrations/20261217000000_in_crowd_init.sql` (**not yet applied**: no Supabase project was provisioned).

| Area | Tables |
|---|---|
| Identity | `profiles` (timezone, reminder defaults) |
| CRM | `creators`, `creator_private_notes` (private), `assets`, `activities`, `tasks`, `pipeline_stages` (seeded per user by trigger) |
| Calendar | `events` (UTC instants, recurrence jsonb, exdates, `google_event_id`), `event_assets`, `stickers` (no FK to events), `reminders` |
| Trades | `trades` (values in cents, flagged as estimates), `deliverables` (owed_by me/them) |
| Conversations | `conversations`, `conversation_members`, `messages` (`logged_manually`), `templates` |
| Sharing | `invitations` (`token_hash`, `shared_fields` allowlist, `expires_at`) |
| Lookbook | `moodboards`, `moodboard_items`, `content_opportunities` |
| Integrations | `integration_connections` (encrypted token, column revoked from clients), `sync_logs` (idempotency key unique) |

Integrity is enforced in the database: `ends_at > starts_at`; an external booking cannot be `confirmed` without `confirmation_received`; URLs must be http(s); sticker coordinates must lie in [0,1]; asset paths must sit under the owner's folder. Foreign keys cascade on owner delete, and lookups have indexes on `(owner_id, …)`.

Apply locally: `supabase start && supabase db reset`.
