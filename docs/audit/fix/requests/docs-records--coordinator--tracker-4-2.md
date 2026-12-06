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
