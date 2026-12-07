# index-a — hand-back

Package: index generator — verses, chapters, books, words, references, days, places, statistics
(`scripts/build_index.py` those parts, shared with index-b; `scripts/build_all.py`; `src/lib/types.ts`; `public/index/**`
through the generator). Builder 1 until 05:36 UTC (stopped by a usage limit; its edits are in commit 22a5f58), builder 2
from 05:50 UTC. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-a` (private copies, scratch builds `t1`–`t4`,
logs, the comparison programs `cmp_index.py`, `cmp_real.py`, `cmp_t4.py`).

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026) — all four closed

Scratch `/tmp/claude-0/s/341990495187/scratchpad/b6/` (`idx/` scratch index build, `tmp/` the --verify folder, `verify_kg.log`).
- **A10c-23 fixed** — `build_all.py --verify --only kg` run at last: 31,541 files rebuilt in 308 s, all identical
  (exit 0). For release-ops: the comment in `scripts/release/release.sh` lines 36–37 says kg costs 25 minutes; it is
  about 5. Search stays outside by nature (Pagefind's bundle is not byte-stable).
- **A10c-04 fixed** — kg's stable output proved by the same run; search runs only when its inputs change.
  HANDOFF §9's trap line about rebuilds moving the data pin can go (coordinator).
- **A10c-15 fixed** — kgcensus and kgdoc ran in release 16's data run and are fresh; KG_PIPELINE.md names build and
  commit equal to `public/kg/manifest.json`; validate_kg --full compares them.
- **A10c-22 fixed** — `figures.json → manifestCounts` names the figure every manifest count is, and `build_index.py`
  stops when they differ (`MANIFEST_COUNTS`); `Figures.manifestCounts` in `src/lib/types.ts`. Scratch build: only
  figures.json (+manifestCounts), manifest.json (generatedAt) and build_report.json (output) differ. Note for me-page:
  My Atlas gives "Talks … of 3,854" (= talkFiles) while the talks list counts 3,705 recordings.
- **For the coordinator's data run:** `scripts/build_index.py` changed (index STALE; kg and sem follow by their keys).

## State — 07:25 UTC: handed back

- **All 15 findings marked: 7 fixed · 4 partly · 2 upstream · 2 deferred** (table below).
- `public/index` = the real run of 06:51–06:58 (`build_all.py --skip kg,sem,kgcensus,kgdoc`, under the data lock; it
  also started the stale `search`, which I stopped after 20 s, untouched — `search--index-a--stale.md`). Every one of its
  3,115 files equals my scratch build `t3` byte for byte apart from `manifest.generatedAt`.
- **The index is STALE since 07:20, on purpose:** the two reader-verse requests (A1a-05, A10b-29) are ported into
  `scripts/build_index.py` (sha256 96f72e9a6140…; equal to the private copy that made the scratch build `t4`, compared by
  program — see "Checks"). No real run of mine for it: the coordinator's `build_all.py` run writes it.
- `scripts/build_all.py` (sha256 f31f6a5e7db7…) is the version installed at 07:04.
- No process of mine is running; the preview server on 5334 is stopped; no file of mine outside the scratch folder.
- Shared type check (started 07:21:49): no error in any file index-a touched (2 errors, both in `CommandPalette.tsx`,
  palette's).

## What the coordinator must do

1. **One `build_all.py` run** when every generator builder has handed back:
   `LOCK_DIR=… bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py`. Stale now (`--list`, 07:24): index
   and graph (since 07:20), coverage, kg, search, sem, kgcensus and kgdoc (never run); only songs is fresh. Notes: `search` wants about 7 GB free (it
   said so at 06:59); `kgcensus` reads all 50,933 stage-4 files; `kgdoc` and `kgcensus` write `docs/KG_PIPELINE.md` and
   `scripts/kg/raw_census.json` — commit both with the data. A builder whose script or list is edited while it runs is
   "not recorded" and stays stale (rerun it); a failed check leaves its builder stale and the run exits non-zero.
2. **After the run:** `python3 scripts/build_all.py --check` → exit 0. Index checks (stage 3 and the lists unchanged):
   `verses/ch/SB_2_01.json` labels start `['Invocation', '2.1.1']`; `xref/SB_7.json → SB_7_05_023` has 255 talk files;
   `figures.json → citations` 50,365; `build_report.json → xref.secondFilesOfARecordingFolded` = verses 355, passages 958, talkFiles 122.
   Optional proof: `TMPDIR=<a scratch folder> python3 scripts/build_all.py --verify` (index, songs, graph, coverage;
   copies `public/index`, about 110 MB, into `$TMPDIR`; about 15 min) → exit 0. The release now stops while any
   shipped builder is stale (`--check`, release-ops' stage "data check"); `DATA_VERIFY=1` adds `--verify` to a release
   that carries regenerated data.
3. `HANDOFF.md` §9 lists "any change under public/index/ (even build_state.json) moves the data pin" as a trap: for the
   index it no longer holds (A10c-04); the line can go once kg is proved too (HANDOFF is yours).
4. **Owner:** A10e-17 starts with the owner's decision on rights (devotees' memoirs; per-book permission).
5. **Upstream report:** A10e-01 (18 prose units filed as his words) and A5a-34 (13 chapters, 1,008 verse files with a
   wrong `chapter_title`) belong in `docs/UPSTREAM_REPORT.md` (lists in their status lines).
6. **Next wave:** "A9c-08 not taken" — timeplace-days' request for `days/<yyyy>.json`, `onthisday/<mm-dd>.json`,
   `counts.json` and (index-b having handed back) `timeline.json`; plan and two points to settle are in
   `requests/index-a--timeplace-days--A9c-08.md`; it goes with the pages' switch.

## Findings

| ID | Status | What |
|---|---|---|
| A10c-06 | fixed | `build_all.py` never records a build that did not happen: sem without its Python packages is "skipped — still stale" (`SEM_NEEDS` = sem's `NEEDS`; exit 3 from the script read the same — sem added it on request) |
| A1b-03 | fixed | the dictionary counts every verse of a word: per book `b`, uses `u`, renderings `mn`; 60 verses chosen across the books; 384 words with a file of their own |
| A1b-05 | fixed | no `*` in any headword or meaning: the word-for-word is read as the verse page reads it (`synonym_pairs`, a port of `wordforword.ts`); all 242,778 links resolve |
| A1b-18 | fixed | a complete word page: every verse of every word (`dict/w/<f>.json`), the page side is language's |
| A3b-09 | fixed | the 12 country/state/district names: `region`, `kind`, no point; folded into the journey (22 of 367 moves → 2 of 354) |
| A10c-10 | fixed | songs counted wherever the library counts itself (manifest, stats, figures; 32,705 files add up) |
| A1a-28 | fixed | `unresolved.json`: 266 references in 2,159 places, each with its reason |
| A10e-01 | upstream | 18 prose units by others filed as his words; meanwhile `scripts/overrides/authorship.json` → `by`/`tier`/`byNote`, badge and line on the pages; kg-generator does the same in the digest |
| A5a-34 | upstream | 13 chapters with another chapter's title; meanwhile `scripts/overrides/chapter_titles.json`, checked against each closing line; 4 CC chapters get `describes` |
| A10e-17 | deferred | memoirs (pastimes): owner's rights decision first; meanwhile unknown top folders are held back and reported |
| A10c-24 | deferred | builds beside and swap where possible; one lock around build_all; plan for a lock marker |
| A10c-04 | partly | no time in committed index files; `generatedAt` kept while the output is unchanged; files written only when their bytes differ; state = keys. Left: Pagefind bundle not byte-stable; kg's stable output not yet run |
| A10c-23 | partly | `build_all.py --verify` and `--check` exist; index proved identical; the release runs `--check` (stops when stale) and `--verify` with `DATA_VERIFY=1` (release-ops, on request). Left: kg not yet proved; Pagefind not byte-stable |
| A10c-15 | partly | `kgcensus` and `kgdoc` in `build_all.py`. Left: their first run (the coordinator's); `validate_kg.py` to compare the document's commit (asked: `kg-generator--index-a--A10c-15.md`) |
| A10c-22 | partly | `figures.json`: 40 figures, each with what it counts; About and Home read it. Left: Explore, palette, My Atlas, time lens, embed (page owners); the sign-in page shows no figures (owner's decision) |

## What the generator does now (index-a's parts)

- Authorship list (A10e-01), chapter titles list with the standing guard against closing lines (A5a-34).
- Dictionary as the verse page links it, complete per word (A12-03, A1b-03, A1b-05, A1b-18).
- Songs counted (A10c-10); `figures.json` (A10c-22); `unresolved.json` (A1a-28); `source_notes.json` from upstream's
  reviewed list `scripts/overrides/source_errata.json` (61 notes; A6b-08, A1a-15).
- Places: `region`/`kind`, `lectures`/`byYear` count recordings, `talkFiles` where files are more (A3b-09, A3b-13);
  `as` = the strings of the source that gave the place (search, A4a-33).
- `manifest.prose` and `proseBooks[].numbered/sections` by the Books page's rule (A10c-03); `manifest.slokaLetters` (A1b-12).
- Since 07:20 (in the next run): the invocations SB_2_01_000 and ISO_00 are labelled "Invocation" (A1a-05); a
  recording kept in two transcript files is cited once in `xref`, `citecounts`, `stats`, `figures`, chapter files and
  contents (A10b-29).
- Unchanged data → unchanged files (fingerprint, `_put`), no run times in committed files (A10c-04).

`build_all.py`: a builder's key = its script, the scripts it is built from, the mirror(s) it reads and only the reviewed
lists its scripts name; `build_state.json` holds per builder `key`, `from` (mirror commits), `check`, `marked` — no
times (run times go to the ignored `build_all.log`); a run whose script or list was edited meanwhile is not recorded; a
builder run from a stale parent is not recorded; coverage is recorded only after `validate_coverage.py` passes; sem
without its packages and, on GitHub Actions, the two document builders are held back (stay stale); `--check` (exit 10),
`--list`, `--mark`, `--verify` (exit 11), `--keep`.

## Checks

- Scratch build of the combined real file (`t3`) against the real run of 06:58: 3,115 files, all identical apart from
  `generatedAt`. Two scratch runs with different hash seeds (06:10): 3,148 identical files.
- `build_all.py --verify --only index` on a copy of `t3`: 3,115 compared, 3,115 identical, exit 0 (07:06–07:14).
- `t4` (A1a-05, A10b-29) against `t3`, by program (`cmp_t4.py`): 95 files differ, every difference intended — 15 xref
  shards, citecounts, stats (`topCited`, `flows` only), figures (`citations` 51,323 → 50,365), 75 chapter files (`cites`
  of 355 verses; one label), 5 contents files, build_report, manifest (`generatedAt`); nothing added; each of the 845
  removed verse→file pairs is a second file whose first file still cites the verse; after the fold the verse→talk pairs
  (32,467) equal the verse→recording pairs.
- Browser (my build with the new index laid over `public/index`, 0 console errors): `/dictionary/ca`,
  `/dictionary/kṛṣṇa` ("Show all 419 verses"), `/places`, `/about`, pieces by others (`KRSNA_WORDS_FROM_APPLE`,
  `SSR_FOREWORD`, `TLC_PROLOGUE`, the SSR contents), chapters `SB_5_18`, `SB_9_07`, `CC_MADHYA_02`, verse `SB_9_07_025`.
- Flows `scripts/qa/flows/audit-index-a.mjs`: `audit-index-a-by-others` (row 9.1) and `audit-index-a-chapter-titles`
  (row 1.4) pass on desktop and phone.
- `build_all.py` in a fake checkout (symlinks to the mirrors): edited-while-running guard, coverage check recorded
  (`check.ok`, `from`), sem skip; `--list`/`--check` with `GITHUB_ACTIONS=true` hold `kgcensus`/`kgdoc` back.

## Files

- Mine: `scripts/build_index.py` (index-a parts), `scripts/build_all.py`, `src/lib/types.ts`,
  `scripts/overrides/authorship.json`, `scripts/overrides/chapter_titles.json`, `scripts/qa/flows/audit-index-a.mjs`,
  `public/index/**` (through the generator, run of 06:58).
- Others' files, small exact edits: builder 1 — `src/components/AuthorityBadge.tsx`, `src/features/reader/Prose.tsx`,
  `src/features/reader/VersePage.tsx`, `src/components/VerseDrawer.tsx`, `src/features/embed/embeds.tsx`,
  `src/lib/data.ts`; builder 2 — `src/features/reader/Chapter.tsx` (two lines: what a CC chapter's closing line says it
  describes; reader-books told).

## Requests

- Written: kg-generator A10e-01 (in), A10c-04 (in), A10c-15 (open, next wave); search A10c-04 (in; bundle not
  byte-stable), stale (note); sem A10c-06 (in); sync A10c-15 (answered: leave it); provenance years (done);
  release-ops A10c-23 (in: `release.sh` stage "data check").
- Answered: index-b real run; upstream A6b-08; pipeline A6b-13; provenance A10c-26; language A1b-03, A1b-12;
  reader-books A10c-03; reader-verse A12-03, A1a-05, A10b-29; search A4a-33; timeplace-places A3b-13;
  timeplace-days A9c-08 (not taken in this wave).

## Left (next wave)

A9c-08 (four new time files, plan in its request); the "left" parts of the four partly findings; A10e-17 once the owner
has decided; A10c-24's lock marker (with release-ops).
