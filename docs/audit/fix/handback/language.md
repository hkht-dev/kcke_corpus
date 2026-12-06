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

## In progress
- Judging the first builder's last, unfinished change (05:34): fewer layout shifts while the index files arrive —
  letter tabs `px-2` → `px-1` (shared.tsx) and the one-row count/book filter of /slokas with a reserved height
  (Slokas.tsx). Not yet measured after the edit.

## Left
- A1b-03 (index-a's finding): page side of the per-book counts. index-a's private generator
  (`w5/index-a/build_index.py`, sample output `w5/index-a/out5b/index`) writes `b`, `u`, `mn`, `f` and
  `dict/w/<f>.json`, and types.ts already declares them (DictEntry, DictWordFile). The page reads only `b` so far.
- Demanding-reader tour of the word pages (keyboard only, 375 px, three themes, every diacritic) → language-x1 …

## Requests
- Out: `requests/index-a--language--A1b-12.md` (manifest.slokaLetters) — no answer yet; index-a's private copy
  already has the line (build_index.py:2413 there).
- In: none.
