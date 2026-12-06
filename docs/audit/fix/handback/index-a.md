# index-a — hand-back (running record)

Package: index generator — verses, chapters, books, words, references, days, places, statistics
(`scripts/build_index.py` those parts; `scripts/build_all.py`; `src/lib/types.ts`; `public/index/**` through the generator).
Builder 2 (took over at 05:50 UTC from builder 1, stopped 05:36 UTC by a usage limit; its edits are in commit 22a5f58).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-a` (private copies `build_index.py`, `build_all.py`;
`build_index.base.py` / `build_all.base.py` = the files at 218e415; `build_index.b1.py` = builder 1's private copy).

## State — 06:41 UTC

- **Port done (06:10):** builder 1's generator work + three additions of mine is in the real `scripts/build_index.py`
  (about 45 complete Edits, the file compiled after each). Before porting: a three-way merge with index-b's real file
  ran into a scratch folder; after porting: two scratch runs of the real file (different hash seeds) give 3,148
  byte-identical files, the second says "nothing changed".
- **06:23–06:28:** the new `scripts/build_all.py` is in (builder 1's redesign, reviewed, plus: a builder that writes into
  the checkout does not run from a stale parent; each builder is keyed only by the reviewed lists its scripts name).
  06:27: `source_notes()` / `public/index/source_notes.json` for upstream (A6b-08, A1a-15), type `SourceNotes`.
- **Real run postponed** at index-b's request (their batch, "index-b in" 06:34). Now: one scratch build of the combined
  real file, compared by program, then the run `--skip kg,sem,kgcensus,kgdoc`; kg-generator then runs
  `--only kg,kgcensus,kgdoc`, sem `--only sem` (agreed in `docs/audit/fix/requests/index-a--index-b--real-run.md`).
- Then: answer the requests, browser checks + `scripts/qa/flows/audit-index-a.mjs`, the remaining marks.

## What the generator now does (ported)

- `scripts/overrides/authorship.json` (18 units, checked against the text at every build) → `books.json` chapter
  entries `by`, `tier`, `byNote`; `stats.json → authorship` (A10e-01).
- `scripts/overrides/chapter_titles.json` (13 chapters, 1,008 verse files) → chapter files, contents, atlas,
  `manifest.chapterTitles`; `describes` where no title can be given; a standing guard against the closing lines (A5a-34).
- Dictionary: headwords exactly as the verse page links them (all 242,778 links resolve), no asterisks in headwords or
  meanings (A12-03, A1b-05); per-book counts `b`, uses `u`, number of renderings `mn`, verses chosen across the books,
  and for the 384 words with more than 60 verses a file `dict/w/<f>.json` with every verse (A1b-03, A1b-18).
- Songs counted (`manifest.counts.songs/songWords`, `stats.songs`) (A10c-10); `figures.json` (A10c-22);
  `unresolved.json` with every place and a reason (A1a-28); places: `region`/`kind` for the 12 country/state/district
  names (no point on the map, folded into the journey) (A3b-09), `as` (search, A4a-33), `lectures`/`byYear` count
  recordings, `talkFiles` the files where they differ (A3b-13); `manifest.prose`, `proseBooks[].numbered/sections`
  (A10c-03), `manifest.slokaLetters` (A1b-12); unchanged files are not rewritten, `generatedAt` and `build_report.json`
  change only when the data does (A10c-04 for the index).

## Done (marked)

(none marked yet — marks follow the real run)

## Left

All 15 findings to mark; requests from language (A1b-12), reader-books (A10c-03), reader-verse (A12-03), search
(A4a-33), timeplace-places (A3b-13) to answer once the run is in.
