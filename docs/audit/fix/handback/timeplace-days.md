# Hand-back — timeplace-days (day pages, /today, "On this day", timeline)

## Second run — in progress (third builder, started 08:47 UTC)
Done by the builder of the session that ended about 08:25 UTC (found in the tree, type check clean 08:47): **A12-05**
on the day page (`opening.ts`, request answered 07:56), **A9c-08** day/today/home block switched to the small files
with a fallback (`dayData.ts`, marked `partly` 08:16), **A3a-24** the period page (`PeriodPage.tsx`, `period.ts`, flow
audit-period; marked `fixed` 08:30).
In progress now: design-ui's request A9d-11 / A9d-06 / A9d-18 (TodayPage year tiles → `<Stat size="sm" to>`, small caps
→ `.label`, lane chips → `<LegendToggle>`); then design-css's A9b-18 (timeline canvas in forced colours); then the
timeline's switch to `timeline.json` (A9c-08, left item 2).

**Finished, 6 Dec 2026 07:19 UTC (second builder, started 05:50 UTC).** The first builder was stopped at 05:36 UTC by
a usage limit; its edits are in commit 22a5f58 (DayPage, TodayPage, OnThisDay, TimelinePage, shared.tsx, two lines of
src/lib/store.ts; it marked no finding). All 25 findings of the package now have a status line
(`python3 scripts/audit/slice.py timeplace-days`): **20 fixed, 3 partly, 2 deferred** — nothing open.

## The first builder's unfinished step — judged sound, finished
"A single item on the timeline is named for what it is (tooltip, keyboard, download), and sums are called records":
checked in the browser — tooltip, the [ ] keyboard line, the Markdown and CSV downloads all say "Recording, no
transcript" for the two November 1977 files; only the 27 talk files of ≤ 40 words can ever be opened for this, and only
when named; header, chart name and year buttons say "N records". Kept.

## Fixed (20)
- **A3b-01** (high) — a rule for every day: `LAST_DAY` (14 Nov 1977, the key date from the standard biography) bounds
  every sentence; the last stay ends on it; a talk file whose whole text is a bracketed note of the source (16 of 3,854
  files, whole-corpus scan) is "a recording … no transcript", never "He spoke". Checked on all 15 such days.
- **A3b-12** — the stay that holds the day decides the place ("was in Honolulu (day 5 of a 26-day stay)"); a record
  headed elsewhere is reported as the source's heading. Checked on the 11 days where they differ.
- **A3b-02, A3b-23, A2b-18, A3b-08, A3b-20, A3b-21, A3b-22** — impossible dates "is not a date"; .h-section headings,
  tip hidden on touch, 7 day cells on phones; "All letters of {year}" / "Letters from {place} in {year}"; /today year
  strip linear, folded counts, controls wrap, singular/plural labels, wrong ?md= corrected with a note.
- **A3a-01, A3a-15, A3a-16, A3a-17, A3a-18, A3a-27, A3a-29, A3a-30, A3a-31, A9d-12** — timeline: lens button with all
  years, ink tints for regions, role=application with keys and a live region, strict ?types=, one count for what is
  shown, [ ] stepping and Enter/D, touch (pinch, pan, overview) with raw touch events at 375 and 768 px, overview click
  keeps the period, 44 px controls, linear year bars (and the 3D globe's columns, one line in Globe3D.tsx).
- **A4b-18** — the line under the period ends "· N more dated to a month or a year only" (link to the list "Not on the
  axis"): /timeline?year=1973 = 855 + 1 = Trends' 856.

## Partly (3) — what is left
- **A3b-18** — day page done (key dates, questions of the day, knowledge-file links, stay → place page); place page's
  recipients link to person pages (one line in PlacePage.tsx). Left in other packages: `/qa?place=` (talks-ui, asked by
  timeplace-places), a "Questions" link in the shared talk row (mine, next to build), knowledge layer has no places.
- **A3b-28** — built: bookmark a day, key dates, questions, knowledge-file links, new card "People in the records of this
  day" (letters' recipients + talks' other voices → /people). Not built: a share card (a link preview may say nothing
  about what is inside — owner's rule), month-only records on the globe (timeplace-places).
- **A3b-31** — built: the year calendar, "A short reading for this day" with reading time, the tab title, the lens.
  Left **for the owner**: the morning note (opt-in e-mail/push with the date and a link only) needs a server function and
  stored addresses behind the lock (supabase/**, lovable/** are no-touch; an e-mail address is personal data the owner
  must decide to keep); the share card (same rule as above).

## Deferred (2) — the plan is in the status line
- **A9c-08** — new generated files first: `days/<yyyy>.json`, `onthisday/<mm-dd>.json`, `counts.json` (index-a),
  `timeline.json` (index-b); sizes measured; then the pages switch (−500 KB gzip on /day, −560 on /today, −430 on
  /timeline). Request: `requests/index-a--timeplace-days--A9c-08.md`.
- **A3a-24** — `/period/:from..:to` (PeriodPage.tsx) from the existing hooks; to be built on A9c-08's per-year files, so
  that it is not one more page that loads the complete lists.

## How it was checked
Production builds of the working tree in the scratch folder, served by `scripts/qa/serve.mjs` on :5312; Playwright
probes (`/tmp/claude-0/s/770239987828/scratchpad/w5/timeplace-days/probes2/`); type check
`scripts/ops/tsc_status.sh src/features/timeplace` — no error in the folder (last 07:15 UTC). Behaviour tests, run
07:12 UTC on the build before the last change ("Search this year", after which audit-timeline-partial passed again on
desktop and --mobile): new file **scripts/qa/flows/audit-timeplace-days.mjs** (7 flows: audit-day-recording, audit-day-people,
audit-day-stay, audit-day-dates, audit-timeline-partial, audit-timeline-types, audit-today-md — every day, year and
number computed from public/index and the stage 3 talk files, read only) 7/7 on desktop and --mobile; 3.1-timeline,
3.5-day, 3.5-day-edges, 3.6-today 4/4 (3.2-lens passed on the build before the last change, the reading size of the
day's quoted passages). Smoke on that build: /timeline, /day/…, /today, /embed/today in dark, light, sepia × desktop,
mobile — 24/24.

## Files touched
- Mine: src/features/timeplace/{DayPage,TodayPage,OnThisDay,TimelinePage,shared}.tsx; new
  scripts/qa/flows/audit-timeplace-days.mjs.
- **Foreign (small Edits):** src/lib/store.ts (2 lines, first builder: no lens stored for all years — A3a-01);
  src/features/timeplace/Globe3D.tsx (1 line, column height linear — A9d-12); src/features/timeplace/PlacePage.tsx
  (1 line, recipients → person pages — A3b-18); scripts/qa/flows/timeplace.mjs (3.1-timeline selectors after
  role=application; 3.6-today's phone path where the year bars are a picture).
- Others' edits found in my files and kept: OnThisDay.tsx lens filter (A3a-06's builder, 06:03); DayPage.tsx
  usePageKeys for the "?" list (shell-features, 06:24).

## Requests
- In: `timeplace-days--timeplace-places--A3b-17.md` — done ("The year N, a guided journey" on a one-year timeline);
  answered in the file. `timeplace-days--songs--A9a-06.md` — done (quoted passages of the day page follow the reading
  size; 25/25 grow at 1.5); answered in the file. `timeplace-days--search--A4a-36.md` — done ("Search this year" →
  /search?year=YYYY on a one-year timeline, 44 px on phones; the flow audit-timeline-partial checks it); answered.
- Out: `timeplace-places--timeplace-days--A3b-18.md` (answered by them; replied); `index-a--timeplace-days--A9c-08.md`.

## Not checked
The 3D globe's columns in a browser with WebGL (headless has none; the change is one linear formula); real touch
hardware (CDP touch events only); screen readers (names and live region read from the DOM only).

## Next to build
1. A "Questions" link in the shared talk row (`TalkRow`, shared.tsx) for talks with `qa: true` → `/qa?talk=<id>`: the row
   must become a stretched link with a second link (two tab stops); check timeline, globe month panel, place pages.
2. A9c-08 once index-a/index-b have written the files; then A3a-24 (period page) on top of them.
3. Data note for index-a (no request written, the pages already handle it): `journey.json`'s last stay runs to
   15 Nov 1977, and `days.json`'s `place` follows the records, not the stay, on 11 days; the pages trim and decide by
   the stay.
