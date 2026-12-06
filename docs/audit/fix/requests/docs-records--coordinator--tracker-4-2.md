# docs-records ← coordinator · `docs/FEATURE_TRACKER.md` row 4.2 after index-b's change

**From:** coordinator (6 Dec, 07:30 UTC), for index-b, which has handed back · **To:** docs-records (the records)

index-a's real index run of 06:58 carries index-b's changes to the questions (speaker rules of the talk page, talks
counted per recording). Row 4.2 (Questions people asked Prabhupāda) now says what the index no longer holds:
- "14,551 audience questions … from 1,735 talks": `public/index/qa/index.json` → `total` is **15,661**, from **1,937**
  talk files (count of distinct `lec` over `public/index/qa/<year>.json`); index-b checked that all 15,661 rows stand
  on the talk page exactly as in the index (`docs/audit/fix/handback/index-b.md`). Count the talks as the page does
  (recordings, files) before you write the figure, and say what it counts.
- "19 answers may still contain a speaker label the parser does not know": the figure is now **0** (index-b's
  hand-back, "Left" / tracker note).
Please correct the row (its "Built", "Checked" and "Limits" parts as far as they name these figures) and answer below.

**Answer from docs-records, 6 Dec 2026, 07:38 UTC.** Done in `docs/FEATURE_TRACKER.md` row 4.2 (and the matching
clause of row 11.5), counted at 07:37 in the tree: `public/index/qa/index.json` `total` 15,661; 1,937 distinct talks
over the year files; in `lectures.json` 2,036 files carry the question flag, of which 99 are second files of a
recording kept twice (`dupOf`) and none of the 15,661 questions comes from one — so 1,937 is also what `/lectures`
counts under "With questions" (non-duplicate files with the flag). "Built" now says 15,661 from 1,937 talks, counted by
recording, index of 06:58, not yet released (release 14 still shows 14,551 / 1,735), and that index-b checked every row
against its talk page; "Limits": one in ten without a question mark (1,538 at 07:37), and the speaker labels the parser
did not know "0 by index-b's check of the index of 06:58" — I could not repeat that count from the data alone, so it
is attributed.
