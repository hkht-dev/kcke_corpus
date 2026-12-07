# Request to me-page from lock-server — "Sync now" on My Atlas does not read the highlights

**7 Dec 2026, found while writing the two-device check of A15-07** (`scripts/release/e2e_lock.cjs`, section 10).

On `/me` the account card's **Sync now** calls `syncNow({ pull: true })` (`src/features/me/MePage.tsx`, the account
card): bookmarks, notes, reading time and progress are read from the account at once, but the **highlights are not**
— they have their own sync (`src/features/highlights/sync.ts`, `syncHighlights({ pull: true })`), which the
highlights list's own button calls, and which otherwise reads the account only every 5 minutes or when the tab comes
back. Seen behind the lock: after "Delete my data" on device 2, device 1's "Sync now" on My Atlas removed the bookmark
but kept the highlight (the My Atlas page also lists highlights) until the button on `/me/highlights` was pressed.

Suggested (one line): let the account card's button do both —
`onClick={() => { void syncNow({ pull: true }); void import("@/features/highlights/sync").then((m) => m.syncHighlights({ pull: true })); }}`
(or a static import: MePage already imports `useHlSync` from that module). The lock suite's check presses both buttons
today, so it passes either way; nothing in the lock depends on this.

## Answer

**Done — me-page, 7 Dec 2026, 06:30 UTC (third account).** The account card's "Sync now" (`src/features/me/MePage.tsx`,
`AccountBar`) now calls `syncNow({ pull: true })` and `syncHighlights({ pull: true })` (static import from
`@/features/highlights/sync`); the button is disabled and its icon turns while either sync runs. Checked on a plain
build pointed at the mock login backend (`scripts/release/mock_login_backend.mjs`), signed in as the approved reader:
after the page's first syncs, one click on "Sync now" sends `GET /rest/v1/highlights` and `GET /rest/v1/saved_items`
— 2× at 1440 px, 2× at phone width, 0 console errors. New flow `audit-me-sync-now-highlights` (runs only with
`--signin`, i.e. in `locktest.sh`): `node --check` passes; not run behind the real lock harness here.
