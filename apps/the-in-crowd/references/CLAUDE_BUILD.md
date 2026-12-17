# THE IN CROWD — Venstium implementation directive
Lashes Bayou™ presents: The In Crowd. The private beauty club. Good taste. Good company. Real connections.

## Start here
Act as senior product engineer. Inspect authenticated GitHub account (`gh auth status`, `gh repo list`) and locate the existing repository named venstium (verify exact owner and spelling). If ambiguous, ask. Do not create a replacement repository. Inspect README, package manager, routes, existing builds directory, database, auth, CI and deployment configuration. Preserve unrelated apps and existing work. If there is an established builds convention, follow it; otherwise propose a location before restructuring. Create feature/in-crowd-calendar from the appropriate base branch. Do not merge or publish without approval.

## Design source of truth
Read references/01-approved-dashboard.png first. Reproduce its visual hierarchy, black sidebar, pink handwritten club wordmark, cream/pink calendar canvas, bold pastel appointment cards, lime highlights, zebra accents, collage banner, pinned photos and doodles. The earlier mobile concept is functional inspiration only; its generic pink styling is superseded. The four JPEGs are mood references, not production assets: create original or licensed artwork rather than embedding third-party poster art. The starter folder is an earlier lightweight HTML/Python prototype, not production architecture. Use it only to understand interaction intent.

## Build architecture and Lovable
Prefer React, TypeScript, Vite, Tailwind and accessible components, consistent with the repository. Use existing Supabase integration if appropriate; otherwise provide migrations and a documented setup. The Python starter is optional local reference only; do not require a Python server for the Lovable frontend. Keep secrets server-side. Verify current Lovable GitHub import capabilities for this account; do not assume arbitrary existing repositories can be imported. Prepare a self-contained Vite app with documented root, build command and environment variables. If Lovable requires a newly linked project/repository, report that blocker and propose a reviewed sync/export path; do not overwrite venstium or create another repo without approval.

## Homepage: The Clubhouse
Calendar is the main workspace, not a secondary page. Desktop: black left navigation, compact collage banner, large week grid with date controls and day/week/month switch, right rail for Add to Your Calendar, The Lineup and optional club vibes. Bottom compact upcoming and weekly totals. Use actual date calculations, America/Chicago default, editable timezone, correct weekdays and overlapping event layout. Demo dates and names must be labeled fictional. On tablet collapse rail into drawer; on phone default to agenda/day with swipe or date navigation and bottom tabs. Never shrink the entire desktop grid into illegibility.

## Functional requirements
- Calendar CRUD, drag/reschedule, resize duration, recurring maintenance, all-day events, category filters, conflict warning, reminders, photos and creator links. Keyboard/touch alternatives to drag. Custom emoji and colors; sticker tray with hearts, crowns, cherries, bows, stars, lips, nails, hair, makeup, camera and trade icons. Decorative stickers persist separately from appointments; move/delete them without changing event times. Provide accessible labels.
- Quick add: service, collab, content, trade, self care, custom. Event editor includes date/time, duration, provider, location, cost, notes, emoji, reference images and status. External bookings remain tentative until confirmed.
- The Girls: searchable creator CRM, social links, specialties, portfolio, rates, contact details, private notes, follow-up, booking link, history. Paste Instagram/TikTok URLs and upload screenshots; no unauthorized scraping.
- The Lineup: editable Kanban stages discovered, interested, contacted, awaiting response, discussion, trade proposed, agreed, booked, completed, ongoing, archived. Follow-up dates and activity history.
- Pretty Privileges: service exchange terms, value each side, cash difference, dates, deliverables, independent fulfillment and outstanding obligations. Trade value is not cash revenue.
- Girl Talk: threads, outreach templates, invitations, attachments and secure collaborator access. Social deep links and manual logging initially; no fake direct-message delivery.
- The Lookbook: image collections, saved links, appointment and profile attachments. The Guest List: invitations and shared proposals. Club Insights: real computed counts and spending. Content opportunities linked to appointments.
- Google Calendar: OAuth, least privilege, secure tokens, stable event IDs, sync logs, conflict handling and no duplicate events. L·OS: inspect existing interface before integration; typed adapter for appointments, maintenance, tasks, actual spending and content. Label disconnected states honestly. No modifications to L·OS without approval.

## Data and security
Use existing auth patterns. Owner-scoped profiles, events, stickers, pipeline stages, activities, trades, deliverables, conversations, memberships, messages, invites, moodboards, assets, reminders, integrations and sync logs. Foreign keys, indexes, timestamps, migrations and RLS. Private notes never shared. Signed asset URLs; validate uploads; expiring invitation tokens; server-side permission checks. Provide demo mode separate from real data.

## Execution
1. Inspect repo and identify safe app location; report findings in PR.
2. Build responsive calendar homepage and design tokens first, then creator CRM, pipeline and trade CRUD. Persist data through existing backend or explicitly labeled local demo adapter.
3. Add integration settings and typed adapters; implement live integrations only with available credentials and approval where needed.
4. Add README, architecture, schema, env example, Lovable handoff instructions and tests. Run lint, typecheck, unit tests and production build; browser-test at 390, 768 and 1440 px. Test event creation/edit/delete, sticker persistence, keyboard controls, date correctness, mobile overflow, pipeline changes and data isolation.
5. Commit and push feature branch, open PR, attach screenshots and preview if available. Report repo URL, app path, branch, PR, build/test results, known gaps, migration status and Lovable import readiness. Do not merge, deploy publicly or provision paid resources without approval.
