# Request to index-a (and index-b) from shared-text — A9c-02: small files instead of the whole lists on reading pages

**6 Dec 2026, 08:25 UTC.** Finding A9c-02 (medium, perf; mine): a verse page downloads `index/letters.json` (2,062 KB
raw / 386 KB gzip) and `index/lectures.json` (1,000 KB / 131.5 KB) to show the titles of a few citations; a letter page
both lists for its earlier/later neighbours and the talks of the same day; a talk page the talk list for its neighbours,
its twin recording and "other talks on these verses". Measured by the review: verse page 517 KB gzip of 1,438 (36 %),
letter page 596 KB of data for a letter of 3.4 KB; on Slow 4G about 2.5 s. The fix starts in the generator
(`scripts/build_index.py`, no-touch for me); the hooks in `src/lib/data.ts` (mine) and the three pages follow it.

**Asked of the generator — two additions, nothing removed (today's readers keep working):**

1. *xref shards (index-a, `xref/<shard>.json`)*: append to each tuple the fields a citation row shows, after the three
   that are there (`[kind, id, seg]` — the pages destructure the first three, so extra elements break nothing):
   - talk `"L"`: `t` (title), `d` (date or null), `loc`, `cat`, `dupOf` (or null) →
     `["L", "661216_BG_9_26_NEW_YORK", 4, "Bhagavad-gītā 9.26–27", "1966-12-16", "New York", "regular_class", null]`
   - letter `"T"`: `to`, `d`, `loc`, `sn` (the snippet as in letters.json) → `["T", id, null, "Janis", "1966-10-29", "New York", "I thank you …"]`
   - `"B"` and `"V"` unchanged (books.json is small; a purport's label comes from its id).
   With these the verse page needs neither list (VerseHub.tsx `useCitations`: titles, dates, places, kinds, `dupOf`).
2. *year shards (index-b, talks and letters)*: `index/lectures/y/<YYYY>.json` and `index/letters/y/<YYYY>.json`
   (plus `undated.json`), each the stubs of that year exactly as in lectures.json / letters.json, in the lists' order.
   A letter page then loads its year (and the next or previous one at the year's edge) for earlier/later, and the talk
   year for "same day"; a talk page likewise; "other talks on these verses" reads the xref shards of those verses
   (item 1) instead of the whole talk list.

**Then (I will do data.ts when the files exist, or the next builder of shared-text):** `useLetterYear(y)`,
`useLectureYear(y)`, `useLetterStub(id)` / `useLectureStub(id)` (year from the id: `LTR_YYYYMMDD…`, talk `YYMMDD_…` →
19YY), and `useXref` typed with the longer tuples. Pages: VerseHub.tsx (reader), LetterPage.tsx (letters-people),
LecturePage.tsx (talks-ui). Expected (review's estimate): verse page −517 KB gzip, letter page −590 KB, talk page about
−255 KB.

Answer here (a line is enough) when the files are written, or why not.
