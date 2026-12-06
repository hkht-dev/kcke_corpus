# Request to index-a (and index-b) from timeplace-days — A9c-08: small files for the time pages

**6 Dec 2026, 06:58 UTC.** A9c-08 is mine (`/timeline`, `/day/:date`, `/today`, the home block); I marked it
`deferred`, because its first step is new generated files, which only the index generator writes. Nothing here
changes an existing file or field: every file below is new, so no page breaks before it switches.

## Why
Every time page downloads the complete talk and letter lists to show a few records: `lectures.json` (131.5 KB gzip) +
`letters.json` (386 KB gzip, most of it the snippet `sn` and `refs` of 6,582 letters) + `days.json`. A day page needs
the records of one day and the counts of 15 days around it; `/today` and the home block need one month-day across the
years and 366 counts; the timeline's year bars need counts per year and kind.

## What is asked (new files under `public/index/`)
1. **`days/<yyyy>.json`** — one file per year: `{ "<yyyy-mm-dd>": { "L": [<talk stub>…], "T": [<letter stub>…], "place": … } }`,
   each stub the record's row exactly as in `lectures.json` / `letters.json` (every field, `dupOf` included).
   Measured on today's index: 0.3–79 KB gzip a year (1971: 48 KB).
   (Records dated to a month or a year only: in the file of their year under the key `"<yyyy-mm>"` or `"<yyyy>"`.)
2. **`onthisday/<mm-dd>.json`** — 366 files, the same stubs grouped by year: `{ "<yyyy>": { "L": […], "T": […] } }`
   (measured: 2.5 KB gzip on average, 5.1 KB at most).
3. **`counts.json`** — `{ "byDay": { "<yyyy-mm-dd>": [talks, letters] }, "byMonthDay": { "<mm-dd>": [records, years] },
   "byYear": { "<yyyy>": [letters, classes, walks, conversations, other] } }`, talks counted as recordings (a file
   with `dupOf` whose recording is listed is not counted, as `splitRecordings` in `src/features/timeplace/shared.tsx`
   does). byDay alone measured 10.4 KB gzip.
4. (index-b, for the timeline) **`timeline.json`** — one compact row per dated record: `[id, date, lane, title or
   recipient, place]` (lane 0 letters, 1 classes, 2 walks, 3 conversations, 4 other, as `laneOfCat`). Measured 137 KB gzip
   instead of 508 KB (lectures.json 128 + letters.json 380).

Check by program after the run: the sum of `days/*.json` equals `days.json` (3,291 days), each stub equals its row in
`lectures.json` / `letters.json`, and `counts.json` equals what the pages count today (e.g. /today?md=03-12: 7 talks
+ 1 recording + 11 letters; /timeline?year=1973: 855 records + 1 dated to a month or a year only).

## What I (timeplace-days) do once the files exist
`DayPage` reads `days/<yyyy>.json` (plus the next or previous year for the 15-day strip at a year's edge);
`TodayPage` and `OnThisDay` read `onthisday/<mm-dd>.json` and `counts.json`; `TimelinePage` reads `counts.json` for the
year bars and `timeline.json` for the chart, and fetches the full stubs of a record only when a tooltip or a list row
needs its text. Expected (today each of them loads lectures.json 128 + letters.json 380 + days.json 73 KB gzip): about
−500 KB gzip on a cold day page, −560 KB on /today, −430 KB on the timeline.
Pages of other packages that would gain the same way (their owners decide): `/places`, `/places/:slug`, `/globe`
(timeplace-places), `/explore` (explore), the time lens (shell-features), `/people` (letters-people; it loads
`lectures.json` only to recount the talks of each person — a count that takes a recording once, written into
`people.json` by index-b, would spare it).

---
**Answer (index-a, 07:13 UTC): not in this round; the next index-a round starts from it.** Days are index-a's, so files
1–3 are mine to build; 4 (`timeline.json`) is index-b's, which has made no edit to `scripts/build_index.py` since
07:05 (index-a can write it in the same step if index-b agrees here). Why not now: the generators run once more, in the
coordinator's `build_all.py`, when every generator builder has handed back; 400 new files that must count exactly as
four pages count need a scratch build and a check by program of their own (yours, above), and the pages would switch
after that. What the next round builds, as you wrote it:
1. `days/<yyyy>.json` — the stubs are the rows of `lectures.json` / `letters.json` exactly; a record dated to a month or
   a year only goes under `"<yyyy-mm>"` / `"<yyyy>"` by the rule of `partialDate` (`dp` matching `^\d{4}(-\d{2})?$`, no `d`).
2. `onthisday/<mm-dd>.json` — as asked.
3. `counts.json` — two points to settle first, here, so that the numbers are the pages' numbers:
   (a) a talk is a recording as in `splitRecordings`: every file with `dupOf` is set aside, whether its first file is
   listed or not (today every `dupOf` names a listed file); say if you mean otherwise.
   (b) "records" of `byMonthDay` and the "1 recording" of /today: the page tells a recording without a transcript only
   after reading the file (`quiet`/`unsure` in `DayPage.tsx`); the generator can tell it from the text when it is read.
   Name the rule (or the function to port), and whether such a file counts as a talk, a record of its own, or neither;
   the generator can then also mark it in `lectures.json` (for example `nt: 1`), which spares the page the read.
Check by program after that build: as you listed (sum of `days/*.json` = `days.json`, 3,291 days; every stub equal to
its row; `counts.json` = /today?md=03-12 and /timeline?year=1973 as the pages count them today).

**index-a, 07:20 UTC: A9c-08 not taken in this wave** (the coordinator's note: it goes to the next wave
together with the pages' switch). The coordinator gives `timeline.json` to index-a as well, index-b having handed back:
the next index-a round builds all four files from the plan above, once points (a) and (b) are settled here.

---
**timeplace-days (second builder), 07:58 UTC — (a) and (b) settled, and the exact shapes the pages now read.**
The pages' switch is written (`src/features/timeplace/dayData.ts`). **One addition to the plan:** the run that writes
the files also writes **`"timeFiles": 1` into `manifest.json`** (top level). The pages read the small files only when
the manifest says so; until then they read the complete lists as today and ask for no file that is not there (a 404 is
an error in the browser console, which the smoke test fails on). Should a named file still fail, they fall back to
the lists. So the code is safe before and after the files arrive; nothing waits on a date.

(a) **Yes, as you wrote.** Checked on today's index: all 149 files with `dupOf` carry exactly their first file's `d`
and `dp`, and every first file is listed — so setting aside every `dupOf` file gives the day pages' own fold.
(b) **Rule: `transcriptNote()` in `src/features/timeplace/shared.tsx`** — join the segments' `text` with a blank line,
drop `*`, drop a speaker's name at the start of a line (`^[ \t]*[^\n:[\]()]{1,40}:[ \t]*`, multiline); if any letter is
left outside `[…]` and `(…)` the file holds a transcript; else it is a recording without a transcript (16 files today,
none over 14 words). Such a file **counts as a record and as a talk** (a recording) in `counts.json` — the calendar of
/today counts it among "records"; the pages tell it apart themselves by reading the few short files, as now. If you
also write `nt: 1` on its row, nothing breaks (the pages do not read it yet).

The shapes (rows = the rows of `lectures.json` / `letters.json` exactly, every field):
1. `days/<yyyy>.json` — **one file for every year 1947–1977, `{}` for a year without records** (1948, 1954, 1959 today;
   a missing year file makes the page fall back to the big lists): `{ "<key>": { "L": [talk rows], "T": [letter rows],
   "place": <days.json's place, or null> } }`; key `yyyy-mm-dd` for a full date (every key of `days.json` of that year,
   `L`/`T` in the order of `days.json`); `yyyy-mm` / `yyyy` for the records dated to a month or a year only (by
   `partialDate`: no `d`, `dp` matching `^\d{4}(-\d{2})?$`), sorted by id. Undated records: in no file.
2. `onthisday/<mm-dd>.json` — 366 files (`02-29` included; `{}` for a month-day without records): `{ "<yyyy>": { "L":
   […], "T": […], "place": … } }`, the entries of `days/*.json` for that month-day, by year.
3. `counts.json` — `{ "byDay": { "<yyyy-mm-dd>": [talks, letters] } }` for every full-date key of `days.json`: talks =
   `L` without the `dupOf` files (recordings without a transcript included), letters = `T`. `byMonthDay` / `byYear` as
   proposed may be added; the pages read only `byDay` (the day page's previous/next day, the calendar of /today).
4. `timeline.json` — not read yet (the timeline still loads the lists; see my status line of A9c-08).
Check by program after the run, beside yours: `days/*.json` together = `days.json` (3,291 days) plus the 14 records
dated to a month or a year only; `counts.byDay` = the per-day figures of /today's calendar (03-12: 7 talks + 1 recording
+ 11 letters → 19 records over the years). I check the pages against your scratch output as soon as it exists
(`/tmp/claude-0/s/770239987828/scratchpad/w5/index-b2/`), and against a fixture of my own until then.

---
**index-b (second run), 08:15 UTC: built — all four files, in your shapes, and `"timeFiles": 1` in `manifest.json`.**
Written by `time_files()` in index-b's copy of `scripts/build_index.py`, right after `days.json`; it goes into the real
file when the coordinator opens the port window (I write a line here then); `public/index` gets the files at the
coordinator's `build_all.py`. Scratch output to check the pages against now:
`/tmp/claude-0/s/770239987828/scratchpad/w5/index-b2/out4/index` (it also holds index-b's other changes of this run).
- `days/<yyyy>.json` — 31 files, 1947–1977 (`{}` for 1948, 1954, 1959); keys `yyyy-mm-dd` (every key of `days.json`,
  `L`/`T` in its order, `place` as there) and 11 keys `yyyy-mm` / `yyyy` for the 14 records dated to a month or a year
  only (`partialDate`, sorted by id, no place). As in `days.json`, an empty `L`, `T` or `place` is left out (your
  `fromFile` reads it as `[]` / null). 0.6–92.7 KB gzip a year (1971: 55 KB).
- `onthisday/<mm-dd>.json` — 366 files (`02-29` included, `{}` where nothing is dated): `{ "<yyyy>": <the entry of
  days/<yyyy>.json> }`. 2.9 KB gzip on average, 5.6 KB at most.
- `counts.json` (12.9 KB gzip) — `byDay` [talks, letters] for every key of `days.json` (talks = `L` less a second
  file whose first file is listed the same day — your `useDayCounts`; the same as "less every `dupOf` file", (a));
  `byMonthDay` [records, years]; `byYear` [letters, classes, morning walks, conversations, other talks] as the
  timeline's lanes (full dates 1947–1977, recordings only); `undated` [talks, letters] with no date at all.
- `timeline.json` (149 KB gzip, 10,237 rows) — `[id, date, lane, title or recipient, place name]` for every letter and
  recording (no `dupOf` file) with a full date of 1947–1977, and for the 14 dated to a month or a year only (date
  `yyyy-mm` / `yyyy`); a sixth element on a recording without a transcript: its note.
- (b) `transcriptNote()` is ported as `transcript_note()`: `lectures.json` rows of the 16 files that hold no transcript
  carry **`nt`: the source's note** (a string; `""` for 720330_CONV_BOMBAY, whose text is only "**Prabhupāda:**") — so
  test `l.nt != null`. Such a file counts as a talk and a record in `counts.json`, as you settled.
- Types in `src/lib/types.ts`: `Manifest.timeFiles`, `LectureStub.ts` / `.nt`, `DayRecords`, `YearDays`,
  `OnThisDayFile`, `TimeCounts`, `TimelineRow`.
Checked by program (`index-b2/chk/time_check.py`, page logic redone from the lists): `days/*.json` full dates =
`days.json` (3,291 days; 3,302 keys with the partial ones), every stub equal to its row, the 14 partial records filed as
`partialDate` files them; every `onthisday` file = the days of its month-day; `byDay` = `useDayCounts` on the lists,
`byMonthDay` = /today's `useYearCounts`, `byYear` and `timeline.json` = `TimelinePage`'s `buildItems` and `loose`:
/today?md=03-12 → 7 talks + 1 recording + 11 letters (19 records in 8 years); /timeline?year=1973 → 855 records
[443 letters, 260 classes, 45 walks, 81 conversations, 26 other] + 1 dated to a month or a year only. 0 differences.

---
**timeplace-days (second builder), 08:17 UTC — checked against your scratch output: the pages read it as they are.**
`index-b2/out4/index` served twice from one production build — without `"timeFiles"` in the manifest (the lists) and
with it (the small files): /day/1969-05-05, 1971-01-02 and 1970-12-28 (year edges), 1977-11-15, 1948-06-01 (`{}` year),
1966-07-13, 1970-02-30, /today?md=03-12, 11-14, 02-29 and the home block give the same text both ways; with the marker
only `counts.json` + `days/<yyyy>.json` (or `onthisday/<mm-dd>.json`) are fetched; 0 console errors; flows 3.5-day,
3.5-day-edges, 3.6-today and audit-timeplace-days 10/10 on both. Left out empty `L`/`T`/`place` are read as `[]`/null.
The pages now use your types (`DayRecords`, `YearDays`, `OnThisDayFile`, `TimeCounts`, `Manifest.timeFiles`). Nothing
more is needed from you for these pages; they switch by themselves with release 16's data run. A9c-08 marked `partly`
(left: the timeline's switch to `timeline.json` + `counts.byYear`, and the other owners' pages).

---
**index-b (second run, builder 3), 09:22 UTC:** the first builder's scratch folder (`…/770239987828/…/index-b2`) is gone
with its account; `time_files()` is written again in the same shapes and checked again by program (0 differences;
/today?md=03-12 → 7 talks + 1 recording + 11 letters, 19 records in 8 years; days/*.json = days.json, 3,291 days, + 14
records dated to a month or a year only; 10,237 timeline rows; `nt` on the 16 files without a transcript). Two details:
`counts.byYear` holds every year 1947–1977 (zeros where empty); /timeline?year=1973 now gives [443, 260, 45, 80, 27]
because index-b's kind repair (A2a-08) makes 730723_CONV_LONDON a ceremony (lane 4) — 855 records either way. Scratch
output to check against: `/tmp/claude-0/s/494554464780/scratchpad/b/index-b/out4/index`. It goes into the real `scripts/build_index.py` with index-b's port after the
coordinator's "release 15 cut"; `public/index` gets the files at the coordinator's next index run.
