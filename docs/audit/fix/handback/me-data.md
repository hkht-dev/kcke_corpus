# Hand-back — package `me-data` (finished 6 Dec 2026, 07:51 UTC)

My Atlas data: tracker, statistics, store, offline copies, account sync. Owner of
`src/features/me/{Tracker.tsx,mydata.ts,offline.ts,paths.ts,stats.ts,store.ts,supabase.ts,sync.ts}` and the new
`src/features/me/Backup.tsx`. Scratch `/tmp/claude-0/s/770239987828/scratchpad/w5/me-data` (ports 5342 / 5343, both
stopped at the end).

## Result: 18 findings — 14 fixed, 2 partly, 1 needs-owner, 1 deferred
| ID | status | what |
|---|---|---|
| A7b-03 | needs-owner | songs and knowledge pages have their own sections; a song counts as read, is in Recently read and Continue reading. The account takes the two sections once the owner applies `docs/owner/0005_lock_rules.sql` §3 (lock-server's, prepared); until then the time waits on the device and is offered again daily. Also open: a "Songs" row on /me (me-page, see below) |
| A7b-04 | fixed | verse rows on the chapter page and the side-panel verse count as read after ten seconds |
| A7b-06 | fixed | "Delete my data" empties the caches of opened texts (keeps code and offline books) and the profile name; confirmation says so |
| A7b-07 | fixed | storage that never throws; /me says when the browser keeps nothing or is full; "In this window now" instead of the false "On this device now" |
| A7b-08 | partly | every stored field checked and repaired at read-back; left: a "Reset settings" button on the error screen (shell-features; `resetSiteStorage()` is ready) |
| A7b-09 | deferred | one device after another now adds up (the account's figure is taken first); two devices at the same time count once; wording corrected (code, tracker row 8.3); plan below |
| A7b-10 | fixed | three-way note merge (`seen`); first sync keeps the account's note and earlier date; both texts kept when both changed |
| A7b-13 | fixed | deletion elsewhere recognised (`base`); nothing sent back; only new reading afterwards |
| A14-11 | fixed | header link named "Access" (xl), 44 px on phones; quick search offers it (palette) |
| A7b-15 | fixed | one window counts at a time (lease `vani-tick`) |
| A7b-16 | fixed | ten seconds of attention per text, seconds to the page they were spent on |
| A7b-17 | fixed | three minutes without a touch on a text, one minute elsewhere; /me says so |
| A7b-18 | fixed | the day moves at midnight by itself: header ring and /me |
| A7b-19 | fixed | data line "reading time on N days"; "reading days" = days with ≥ 1 minute |
| A7b-35 | fixed | Recently read uses the bookmark's name for the text |
| A8b-18 | fixed | the header shows an initial, never the provider's picture |
| A7b-37 | fixed | "Restore from a file" with preview; storage health line; back-up reminder; persistent storage asked at the first bookmark |
| A13-24 | partly | journey, song book and place (#pN, #v-…, #S07, #stN) kept in Continue reading and Recently read; left: paragraph ids in letters (letters-people) |

Also done on request:
- **A15-02, the rest** (gate-client's finding, `requests/me-data--gate-client--A15-02.md`, answered): a page load no
  longer reads the account every time. `localStorage["vani-sync-at"]` (times only) holds the last full read, look and
  sync of this browser, shared by every window; a full read only when none in 10 minutes (or first sync, or "Sync
  now"), otherwise at most today's and yesterday's reading time once in 30 s. Highlights did the same for their table.
  gate-client can close A15-02.
- **A9b-12, header link** (shared-text's, `requests/me-data--shared-text--A9b-12.md`, answered): the name begins with
  what the link shows, "12m read today, of a 15-minute goal. Open My Atlas"; axe `label-content-name-mismatch` clean.
- `requests/me-data--me-page--A13-18.md`: points 1–3 done in my files, point 4 via the wording edits below (answered).

## Files changed
- Mine: `store.ts`, `sync.ts`, `Tracker.tsx`, `paths.ts`, `mydata.ts`, `offline.ts`, `stats.ts`; new `Backup.tsx`.
  `supabase.ts` unchanged.
- Foreign, small exact edits (named in the marks):
  - `src/features/me/MePage.tsx` (me-page had finished at 06:47, before my request): `useTodayKey()` ×2,
    `<Backup signedIn={signedIn} />`, "In this window now", the data line, three wordings (songs; idle and two
    windows; kept texts in the delete confirmation), the progress hint, Recently read links to `r.resume ?? r.href`.
  - `src/components/BookmarkButton.tsx` (shared-text): `data-bookmark-href` / `data-bookmark-title` on the wrapper.
  - `scripts/qa/flows/me.mjs` (qa-flows): 8.2-dashboard follows the new header name (A9b-12).
- New test: `scripts/qa/flows/audit-me-data.mjs` — 11 flows (`--only audit-me-data`), all pass on my production
  build; the whole section 8 (`--only 8`, 27 flows incl. me-page's) passes.

## What the coordinator must do
1. **Owner**: apply `docs/owner/0005_lock_rules.sql` (lock-server's): §3 lets the account take songs and knowledge time
   (A7b-03), §8 clears the profile name in `delete_my_data()` (the app also does it itself). Nothing else from me.
2. **me-page** (a later pass; `requests/me-page--me-data--A7b-07.md`, update at the end): a "Songs" row in "How far
   you have read" (progress set `songs`, total from `/index/songs/index.json`), and a "Clear" button for the kept
   texts (`clearKept()` in offline.ts).
3. **shell-features**: "Reset settings" on the error screen with `resetSiteStorage()` (`requests/shell-features--me-data--A7b-08.md`) → closes A7b-08.
4. **letters-people**: paragraph ids `p<n>` in `LetterBody` and scroll to `#p<n>` on arrival
   (`requests/letters-people--me-data--A13-24.md`) → closes A13-24.
5. **lock-server**: one comment in `0001_init.sql:118` (`requests/lock-server--me-data--A7b-09.md`).
6. **qa-flows** (note only): `8.1-time` is flaky on a busy machine; the cause and a one-line fix are in
   `requests/qa-flows--me-data--A7b-17.md` (the tracker is right).
7. docs-records already changed FEATURE_TRACKER row 8.3 (A7b-09); highlights already did their part of A15-02.

## A7b-09 — plan for per-device counting (deferred)
Add `device text not null default ''` to `reading_time`, primary key (user_id, day, section, device); the batch RPC
takes the device id (a random id kept in the browser) and keeps `greatest()` per device; pulls sum the rows per day and
section. To count nothing twice at the switch, each device writes its own rows only for days from the switch on;
older rows (device '') stay as they are and keep today's max rule. Client: keep the device's own figure per day apart
from the sum shown. Needs owner SQL and a coordinated release of app and database.

## How it was checked
- Production builds of the shared tree against a stand-in database (`mock.mjs`, port 5343): first sign-in merge, notes
  changed on two devices, deletion on another device, account switch, held sections, delete with caches, load
  throttling (`a1502.cjs`: 14 checks), My Atlas edits (`mepage.cjs`: 10 checks), admin link, Google initial.
- Node bundle of the stores (`unit/unit.ts`, 17 checks): merges, deletion elsewhere, export → restore round trip,
  `resetSiteStorage`.
- Flows: `--only 8` 27/27; two passed only on the retry: `8.1-time` (cause in point 6 above) and highlights'
  `audit-hl-A7b-01-study-notes` (a click timeout on a busy machine). Type check of the whole tree clean at 07:49:25 UTC.
- Not checked here: the real database (the owner's), a real phone, the lock suites (run by every release).
