# Hand-back — upstream (running record)

**Package:** upstream — one report of everything that has to be corrected in the source repository
(`zelarhq/kkce-kg-poc`, read only), with exact file lists taken by program from the mirrors.
**Owns:** `docs/UPSTREAM_REPORT.md`, `scripts/overrides/**` (except `scripts/overrides/authorship.json`, index-a's;
`scripts/overrides/chapter_titles.json` was also written by index-a for A5a-34 and is left to it).

## State (kept current while working)
- Started 6 Dec 2026 ~05:55 UTC. Read BUILDER_BRIEF, BUILD_BRIEF, the three findings (A1a-15, A6b-08, A8b-03) and the
  request `requests/upstream--reader-verse--A12-07.md`.
- Done: counted A1a-15 over all 32,705 stage 3 files (only BBD_CH01; 15 words, 14 lines, again in the chunks);
  counted A6b-08 over all 20,301 verse files; built and verified the reviewed list
  `scripts/overrides/source_errata.json` (92 units, 131 places, every place found in the mirror).
- In progress: stage 4 key-path count for A8b-03 (background, scratch `a8b03.py`); then the checker
  `scripts/overrides/check_source_errata.py`, then `docs/UPSTREAM_REPORT.md`.
- Left: requests to index-a / reader-verse / reader-books for the reader note; mark the three findings; final hand-back.

Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/upstream` (scans `a1a15.py`, `a6b08.py`, `a8b03.py`; the list
builder `build_errata.py`).
