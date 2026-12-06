# index-a — hand-back (running record)

Package: index generator — verses, chapters, books, words, references, days, places, statistics
(`scripts/build_index.py` those parts; `scripts/build_all.py`; `src/lib/types.ts`; `public/index/**` through the generator).
Builder 2 (took over at 05:50 UTC from builder 1, stopped 05:36 UTC by a usage limit; its edits are in commit 22a5f58).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-a` (private copies `build_index.py`, `build_all.py`;
`build_index.base.py` / `build_all.base.py` = the files at 218e415).

## State — 05:52 UTC

- In progress: taking stock. Builder 1's generator work (authorship list, chapter titles, dictionary, songs totals,
  regions, unchanged-file writing, unresolved.json, figures.json) is in the private copy only — **not yet ported** into
  `scripts/build_index.py`. Its page side is in the tree already (types.ts, data.ts `useChapterTitle`, AuthorityBadge,
  Prose.tsx, VersePage, VerseDrawer, embeds) and falls back to the present index while the fields are absent.
- No real run into `public/` yet. No finding marked yet.

## Done

(none marked yet)

## Left

All 15 findings (see `python3 scripts/audit/slice.py index-a`); requests from language (A1b-12), reader-books (A10c-03),
reader-verse (A12-03), search (A4a-33), timeplace-places (A3b-13) — answered in each file once ported and run.
