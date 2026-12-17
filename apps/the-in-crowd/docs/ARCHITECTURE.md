# Architecture

```
apps/the-in-crowd
├─ src/lib            pure logic: time.ts (Intl-based tz math), calendar.ts (recurrence, overlap layout, conflicts)
├─ src/data           types.ts · store.ts (ClubStore + persistence adapter) · selectors.ts (guest projection, insights, URL parsing) · demo.ts (fictional seed)
├─ src/integrations   googleCalendar.ts · los.ts — typed adapters that honestly report "not connected"
├─ src/components     calendar/ (TimeGrid, Month/Agenda, EventEditor, Stickers) · shell/ · art/ (original SVG art) · ui/
├─ src/pages          one file per club area
└─ supabase           migrations (schema + RLS + storage) · functions (guest-proposal reference, google-calendar-sync skeleton)
```

## State and persistence
`ClubStore` holds one owner's state and exposes intention-level methods (`addEvent`, `moveEvent`, `addSticker`, `moveCreatorToStage`, …). React reads it through `useSyncExternalStore`. Persistence goes through a `KeyValueStorage` interface:

- **Local demo adapter (current).** `localStorage["incrowd:v1:<ownerId>"]`. Each owner gets an isolated key, and imports are re-scoped to the current owner.
- **Supabase (next).** Replace persistence with per-entity queries (TanStack Query recommended) against the tables in the migration. RLS enforces `owner_id = auth.uid()` on every table.

## Time model
Timed events are stored as UTC instants. All-day events also store inclusive `startDate`/`endDate` keys. The grid renders in the owner's IANA timezone using only `Intl`, with no tz library. `zonedToUtc` resolves DST gaps and overlaps. Recurrences step in **wall-clock** time, so a 6 PM maintenance appointment stays at 6 PM across DST changes.

## Calendar rendering
`expandOccurrences` expands series inside the visible range. `layoutDay` splits events at midnight and groups overlaps into clusters with a greedy column assignment. Drag, resize and keyboard moves all go through `store.moveEvent(id, deltaMs, newDuration?)`. Moving an occurrence of a recurring series shifts the whole series, and the UI says so.

## Responsive strategy
- ≥1280 px: black sidebar, week grid and right rail.
- 1024–1279 px: sidebar; the rail becomes a drawer.
- 768–1023 px: icon rail and drawer.
- <768 px: header, bottom tabs and a center quick-add button. Only Day and Agenda views are offered (with swipe to navigate), so the 7-column grid is never squeezed.
