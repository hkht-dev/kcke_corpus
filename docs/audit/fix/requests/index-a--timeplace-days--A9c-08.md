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
