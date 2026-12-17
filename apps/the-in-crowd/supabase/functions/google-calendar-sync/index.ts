// Supabase Edge Function (Deno) — google-calendar-sync
// STATUS: design skeleton, NOT deployed, NOT connected. Requires approval + a Google OAuth client.
//
// Flow
//  1. GET  ?action=start     → redirect to Google consent (scope: https://www.googleapis.com/auth/calendar.events,
//                              access_type=offline, state = signed owner id + nonce).
//  2. GET  ?action=callback  → exchange code server-side; encrypt refresh token with TOKEN_ENCRYPTION_KEY;
//                              upsert integration_connections (owner-only, ciphertext never client-readable).
//  3. POST ?action=push      → for each changed event: id = events.google_event_id ?? stableGoogleEventId(events.id);
//                              events.insert with that id, on 409 → events.patch (idempotent, no duplicates).
//                              Compare Google `updated` with our updated_at; if both changed since last sync,
//                              write a sync_logs warn row and DO NOT overwrite (conflict surfaced in Settings).
//  4. Every request writes sync_logs rows (info/warn/error) with an idempotency_key.
//
// Secrets (set with `supabase secrets set`, never VITE_*):
//   GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REDIRECT_URI, TOKEN_ENCRYPTION_KEY
Deno.serve(() =>
  Response.json({ ok: false, status: 'not_connected', reason: 'Google Calendar sync is not configured for this project.' }, { status: 501 }),
);
