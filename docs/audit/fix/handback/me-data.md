# Hand-back — me-data (My Atlas data: tracker, statistics, store, offline copies, account sync)

Builder: me-data · scratch /tmp/claude-0/s/770239987828/scratchpad/w5/me-data · ports 5342/5343

## Running record (kept current while working)

- Started: read BUILDER_BRIEF, BUILD_BRIEF, DESIGN_RULES; read all 18 findings in full.
- Requests to me-data at start: none (`docs/audit/fix/requests/me-data--*` empty).
- Code read (all 8 files + MePage, charts, BookmarkButton, Chapter, VerseDrawer, sw.js, access.ts, migrations 0001–0004).
- me-page is rewriting MePage.tsx at the same time: everything my findings need on the page goes to it as ONE
  request file (`requests/me-page--me-data--*.md`), not as edits of mine.
- Done (steps 1–3): `store.ts` (checked read-back, safe storage + health flag, sections songs/knowledge, `owner`,
  per-day `base`, `heldDays`/`refusedAt`, bookmark `seen`, today store), `paths.ts` + `Tracker.tsx` (lease between
  windows, per-page attribution, attention model for verse rows, drawer, resume address with journey and place, admin
  link named "Access", no provider picture), `sync.ts` (claimDevice, look-before-push, held new sections, three-way
  note merge, unsent-tail progress, deletion elsewhere recognised, delete clears kept texts and display name),
  `offline.ts` `clearKept()` (asked by me-page).
- Request from me-page (`requests/me-data--me-page--A13-18.md`): points 1–3 done in my files (answer to be written
  in the file); point 4 (A7b-19 wording) with step 4.
- In progress (step 4 of 4): `mydata.ts` (summary, restore from export) + new `Backup.tsx`.
- Next: build, mock backend test, behaviour test file, requests, marks.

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
