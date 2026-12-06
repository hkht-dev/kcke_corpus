# Hand-back — me-data (My Atlas data: tracker, statistics, store, offline copies, account sync)

Builder: me-data · scratch /tmp/claude-0/s/770239987828/scratchpad/w5/me-data · ports 5342/5343

## Running record (kept current while working)

- Started: read BUILDER_BRIEF, BUILD_BRIEF, DESIGN_RULES; read all 18 findings in full.
- Requests to me-data at start: none (`docs/audit/fix/requests/me-data--*` empty).
- Code read (all 8 files + MePage, charts, BookmarkButton, Chapter, VerseDrawer, sw.js, access.ts, migrations 0001–0004).
- me-page is rewriting MePage.tsx at the same time: everything my findings need on the page goes to it as ONE
  request file (`requests/me-page--me-data--*.md`), not as edits of mine.
- In progress (step 1 of 4): rewriting `store.ts` — checked read-back (merge/migrate), safe storage + health flag,
  sections songs/knowledge, `owner`, per-day `base` (what the account held) for detecting a deletion elsewhere,
  `heldDays`, bookmark `seen`, today store.
- Next: step 2 `paths.ts` + `Tracker.tsx`; step 3 `sync.ts`; step 4 `mydata.ts` + new `Backup.tsx`; then build, mock
  backend test, requests, marks.

## Findings

| ID | status | note |
|---|---|---|
| A7b-03 | open | |
| A7b-04 | open | |
| A7b-06 | open | |
| A7b-07 | open | |
| A7b-08 | open | |
| A7b-09 | open | |
| A7b-10 | open | |
| A7b-13 | open | |
| A14-11 | open | |
| A7b-15 | open | |
| A7b-16 | open | |
| A7b-17 | open | |
| A7b-18 | open | |
| A7b-19 | open | |
| A7b-35 | open | |
| A8b-18 | open | |
| A7b-37 | open | |
| A13-24 | open | |
