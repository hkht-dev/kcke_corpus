# Hand-back — language (Sanskrit dictionary, word pages, śloka index)

**Running record — in progress (second builder, started 06 Dec 2026 ~05:55 UTC).** The first builder was stopped at
05:36 UTC by a usage limit; its edits are in commit 22a5f58 (shared.tsx, Dictionary.tsx, Slokas.tsx, WordPage.tsx,
scripts/qa/flows/audit-language.mjs, one line each in scripts/qa/flows/language.mjs and
src/features/provenance/OpenData.tsx). This file is kept current: if this builder is stopped too, continue from
"In progress" below.

Owns: `src/features/language/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/language` (check scripts
check.cjs, check_manifest.cjs, check_books.cjs, measure.cjs, targets.cjs, cls.cjs …). Ports 5310 / 5311.

## Findings (5)
| id | status | what |
|---|---|---|
| A1b-04 | fixed (1st builder) | Devanagari in both boxes and on /dictionary/:word read as IAST (readQuery → devanagariToIast) |
| A1b-10 | fixed (1st builder) | letter row is one tab list (roving tabindex, ← → Home End), focus ring on the filter box |
| A1b-12 | partly (1st builder) | letters without entries cannot be opened, no failed request; LEFT: manifest.slokaLetters from index-a |
| A1b-15 | fixed (1st builder) | word page says what each figure counts ("Verses", shares of all verses) |
| A1b-23 | fixed (1st builder) | dictionary button on an English word ends on the lookup by meaning |

## Done by this (second) builder
- **Judged the first builder's unfinished change: sound, kept.** Letter tabs `px-1` (a count of five signs fits the
  44 px tile, the row does not re-flow when counts arrive) and the one-row count/book filter of /slokas with its height
  reserved (R12: toolbars take one row). Measured with cls.cjs (file held back 1.3 s): no shift from either row at
  1360 or 375 px; what moves is only the site footer (shell, finding A4b-01, not mine).
- **Word page ready for index-a's new dictionary (A1b-03, page side)** — WordPage.tsx reads the contract that
  types.ts declares (DictEntry b/u/mn/f, DictWordFile): tiles and chart from `b`; meanings counted in uses when `u`
  ("also 1,470 52%" of 2,829 uses, bar "1,470 of 2,829 uses"; caption "2,829 times in its 2,175 verses"); Meanings
  tile = `mn` ("30 — the 12 most frequent are listed"), last row "Other meanings (18), not listed here"; "60 of 2,175,
  chosen across the books"; button "Show all 2,175 verses" loads `dict/w/<f>.json` on request → all verses book by
  book, 120 per book then "Show the other N verses of <book>" (focus kept: caption, then first verse added). Old data
  (public/index today) unchanged: "Books 1 or more — counted in the 60 verses listed", no button.
  Dictionary.tsx: "+N more" uses `mn`; reverse lookup says "· 1,470 times" for a word counted in uses (else "in N verses").
  Checked: check_new.cjs, 57/57, on port 5311 (my build + index-a's sample output out5b laid over public/index) and
  5310 (data as it is): ca, dharma, kṛṣṇa, dharma-kṣetre, reverse "also", /slokas counts; 0 console errors, 0 failed requests.
- Dictionary: the word cloud is drawn only once the list above it is there (it was pushed down by 0.03 CLS at 1360).
- /slokas passes `counting` while the manifest is on its way (ready for manifest.slokaLetters).

## In progress
- Re-measuring layout shifts after the two changes above; updating scripts/qa/flows/audit-language.mjs so that
  5.1-word-figures follows the new counts (uses) when index-a's data lands.

## Left
- Demanding-reader tour of the word pages (keyboard only, 375 px, three themes, every diacritic) → language-x1 …
- Mark language-x ids: phone targets of the first builder (word page book rows, verse chips, foot links; sort button;
  cloud words; /slokas book chips) and the layout-shift work.

## Requests
- Out: `requests/index-a--language--A1b-12.md` (manifest.slokaLetters) — no answer yet; index-a's private copy
  already has the line (build_index.py:2413 there).
- In: none.
