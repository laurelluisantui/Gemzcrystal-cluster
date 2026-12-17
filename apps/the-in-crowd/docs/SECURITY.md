# Security & privacy

- **Owner isolation.** Every table has `owner_id` with RLS `owner_id = auth.uid()` for all operations. The demo adapter keeps a separate storage key per owner, and a test covers this.
- **Private notes.** Stored in their own table/collection (`creator_private_notes`). The guest projection (`resolveGuestView`, mirrored by the `guest-proposal` Edge Function) never reads them, and a test checks that notes, emails and phone numbers do not appear in a shared payload.
- **Invitations.** 32-byte random tokens, of which only a SHA-256 hash is stored server-side. They expire after at most 30 days (enforced by a DB check), can be revoked, and share only the fields you choose. Guests never get table access; all reads go through the service-role function.
- **Assets.** A private bucket `in-crowd-private` with paths under `<owner_id>/…`, storage RLS per folder, served by **signed URLs** only. Uploads are validated by MIME type allowlist (png/jpeg/webp/gif) and an 8 MB limit, both client-side and in the bucket configuration.
- **Secrets.** Only `VITE_SUPABASE_URL` and the anon key reach the browser. OAuth client secrets and the token-encryption key live in Edge Function secrets. Refresh tokens are stored encrypted, and clients can neither select nor modify that column.
- **No impersonation of platforms.** There is no scraping of Instagram or TikTok, and no simulated DM delivery. Messages are flagged `logged_manually`.
- **Money semantics.** `cost` is actual cash. Trade values are estimates that are never added to spending or revenue.
