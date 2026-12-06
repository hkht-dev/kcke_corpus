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
- Wording added by me: "He spoke twice", "one letter", "an 8-day stay", "The source places one talk … in London",
  "One recording is also dated this day" (DayPage.tsx).

## In progress
- Next: A3a-01, A3a-29, A3a-30, A3b-02, A3b-08, A3b-20, A9d-12 (medium) — verifying the first builder's code, then marking.

## Left
- The low findings and ideas; the behaviour tests: scripts/qa/flows/timeplace.mjs fails on two points because of
  intended changes (3.1-timeline waits for canvas role="img" — the chart is now role="application" (A3a-16); 3.6-today
  expects the old bar labels "0 talks, 1 letters" (A3b-22)). To do: small Edits there + scripts/qa/flows/audit-timeplace-days.mjs.

## Requests
- In: `requests/timeplace-days--timeplace-places--A3b-17.md` (timeline of one year → "The year N, a guided journey") — not done yet.
