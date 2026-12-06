# Hand-back — timeplace-days (day pages, /today, "On this day", timeline)

**Running record — in progress (second builder, started 06 Dec 2026 05:50 UTC).** The first builder was stopped at
05:36 UTC by a usage limit; its edits are in commit 22a5f58 (DayPage, TodayPage, OnThisDay, TimelinePage, shared.tsx,
two lines of src/lib/store.ts; it marked no finding). This file is kept current: if this builder is stopped too,
continue from "In progress" below. QA build: `bash /tmp/claude-0/s/770239987828/scratchpad/w5/timeplace-days/build.sh`
(waits for the shared Vite lock), server `node scripts/qa/serve.mjs --dist …/timeplace-days/dist --port 5312`,
probes in `…/timeplace-days/probes2/` (helper lib.cjs).

## The first builder's unfinished step — judged sound, finished
"A single item on the timeline is named for what it is (tooltip, keyboard, download), and sums are called records":
checked in the browser — tooltip, the [ ] keyboard line, the Markdown and CSV downloads all say "Recording, no
transcript" for the two November 1977 files; only the 27 talk files of ≤ 40 words can ever be opened for this, and only
when named; header, chart name and year buttons say "N records". Kept.

## Done (marked)
- A3b-01 fixed — LAST_DAY rule + recordings without a transcript (all 15 such days checked by program in the browser).
- A3b-12 fixed — the stay decides the place; other headings reported as the source's.
- A3a-01, A3a-15, A3a-16, A3a-17, A3a-18, A3a-27, A3a-29, A3a-30, A3a-31, A9d-12 fixed (timeline; checked in Playwright,
  touch with raw CDP touch events at 375 and 768 px).
- A3b-08, A3b-20, A3b-21, A3b-22 fixed (/today and the home block).
- Wording added by me: "He spoke twice", "one letter", "an 8-day stay", "The source places one talk … in London",
  "One recording is also dated this day" (DayPage.tsx); the year calendar of /today counts "records" (TodayPage.tsx).
- Foreign files: src/lib/store.ts (2 lines, first builder, A3a-01); src/features/timeplace/Globe3D.tsx (1 line, column
  height linear, A9d-12); scripts/qa/flows/timeplace.mjs (2 selectors of 3.1-timeline: canvas[aria-label^="Timeline of"]
  instead of canvas[role="img"], A3a-16). The qa-flows builder rewrote 3.6-today for the new /today counts itself (06:12).
- Someone else (finding A3a-06) made the home block follow the time lens in OnThisDay.tsx (06:03) — kept.

## In progress
- Running the behaviour tests 3.1-timeline (desktop) and 3.6-today / 3.5-day (--mobile).
- Next: A3b-02, A3b-23, A2b-18, A3b-18, A3b-28 (day page), A4b-18, A9c-08, A3a-24, A3b-31, the request A3b-17,
  scripts/qa/flows/audit-timeplace-days.mjs.

## Left
- (see In progress)

## Requests
- In: `requests/timeplace-days--timeplace-places--A3b-17.md` (timeline of one year → "The year N, a guided journey") — not done yet.
