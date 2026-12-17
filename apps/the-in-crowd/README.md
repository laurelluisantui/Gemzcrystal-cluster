# The In Crowd

**Lashes Bayou™ presents: The In Crowd.** The private beauty club: good taste, good company, real connections.

The app is a calendar-first beauty command center. The homepage, **The Clubhouse**, is a week calendar. Around it sit a creator CRM (**The Girls**), a collab pipeline (**The Lineup**), service trades (**Pretty Privileges**), conversation logging (**Girl Talk**), inspiration boards and a content plan (**The Lookbook**), collaborator invitations (**The Guest List**) and computed stats (**Club Insights**).

> **Status: foundation build.** All features run against a **local demo adapter** that saves to this browser's localStorage, keyed by owner. Supabase migrations are written but **not applied**. Google Calendar and L·OS are **typed adapters only, not connected**. See [Known gaps](#known-gaps).

## Quick start
```bash
cd apps/the-in-crowd
cp .env.example .env.local     # optional; defaults work for demo mode
npm install
npm run dev                    # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build to `dist/` |
| `npm run preview` | Serve the production build on :4173 |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc` |
| `npm test` | Vitest unit + component tests |
| `npm run e2e` | Playwright checks at 390/768/1440 px against `E2E_URL` (default `http://localhost:4173`) and saves screenshots to `screenshots/` |

**App root for hosting or Lovable:** `apps/the-in-crowd` · build `npm run build` · output `dist` · SPA fallback to `index.html`. No Python server is needed. The original `index.html`/`app.py` starter was only a reference prototype.

## Demo mode
On first load the club is seeded with **fictional** creators, handles ending in `.demo`, a fictional brand ("Glow Co. (demo)") and appointments placed relative to the current week. A lime "Demo data" chip marks this. **Settings → Your data** can start an empty club, reload the demo, or export/import JSON.

## Feature map
- **Clubhouse.** Day, week, month and agenda views. Timezone is America/Chicago by default and editable. Dates use real weekdays and handle DST. Overlapping appointments sit side by side. You can drag to reschedule and drag the bottom edge to resize, with keyboard equivalents (focus a card: **Enter** edits, **Alt+↑/↓** moves 15 min, **Alt+←/→** moves a day, **Alt+Shift+↑/↓** changes the duration). Also: recurring maintenance (daily, weekly, every 2 or 3 weeks, monthly, skip one occurrence), all-day events, category filters, live conflict warnings, reminders (in-app, plus browser notifications if you allow them), reference photos, creator links, custom emoji and colors, and Undo on moves and deletes. External bookings stay **tentative** until you record a confirmation.
- **Stickers.** 12 original stickers (hearts, crowns, cherries, bows, stars, lips, nails, hair, makeup, camera, trade, sparkle) pin to a week page. They are stored separately from appointments. Drag them, or focus one and use the arrow keys; **R** rotates, **+/−** resizes, **Delete** removes. Moving or deleting a sticker never changes an appointment.
- **The Girls.** Searchable and filterable CRM with social links, specialties, portfolio uploads, rates, contact details, private notes (stored separately), follow-ups, booking link and history. Quick capture parses a pasted Instagram or TikTok URL for the handle only (no scraping). The PWA share target feeds into quick capture.
- **The Lineup.** Kanban with 11 editable stages (rename, reorder, add, delete when empty). Cards move by drag-and-drop, by arrow buttons or from a select menu, and every move is logged as activity.
- **Pretty Privileges.** Trades: what each side gives, estimated values, the cash difference and who pays it, dates, deliverables, separate fulfillment for each side, and open obligations. Trade value is never counted as revenue or spending.
- **Girl Talk.** Threads, editable templates with placeholders, deep links (ig.me, TikTok, mailto, sms) and manual logging. It never claims a message was delivered.
- **The Guest List.** Expiring invitations with 256-bit random tokens. You choose which fields to share; private notes, contact details, costs and the calendar are never included. Collaborators can accept or decline.
- **The Lookbook.** Image and link boards whose items can attach to appointments, plus a content plan linked to appointments and creators.
- **Club Insights.** Every number is computed from saved data.

## Docs
[Architecture](docs/ARCHITECTURE.md) · [Database schema](docs/DATABASE_SCHEMA.md) · [Security](docs/SECURITY.md) · [Design system](docs/DESIGN_SYSTEM.md) · [L·OS integration](docs/LOS_INTEGRATION.md) · [Lovable handoff](docs/LOVABLE_HANDOFF.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md)

## Known gaps
- No Supabase data adapter yet. The schema and RLS are ready in `supabase/migrations`; the client still uses the local adapter (Settings says so).
- Google Calendar OAuth and sync are designed (`supabase/functions/google-calendar-sync`) but not implemented or connected.
- The L·OS interface was not accessible to this build, so there is only a typed contract.
- Demo-mode invitations work only in the same browser. Real guest access needs the `guest-proposal` Edge Function.
- Images are downscaled data URLs in demo mode. Large libraries can hit the localStorage quota, and Settings shows the error if that happens.
