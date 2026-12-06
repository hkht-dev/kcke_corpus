# Hand-back — package `docs-records` (running record, kept current while the work went on)

Owner of: `HANDOFF.md` (not §5, §6, §11 — the coordinator's), `CLAUDE.md` (facts only, no rule loosened), `README.md`,
`docs/FEATURE_TRACKER.md`, `docs/STATUS_REPORT.md`. The coordinator writes these files too: small exact Edits only,
each re-read just before. Every correction was checked against the code or the data, not against another document.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/docs-records` (the QA server on port 5374 was stopped at 07:38).

## State (07:39 UTC, 6 Dec): finished
- 42 findings: **37 fixed, 3 partly, 1 deferred, 1 needs-owner** (`docs/audit/fix/status/docs-records.jsonl`; the last
  line per id counts).
- All 9 requests addressed to this package are answered in their files (release-ops "handoff" items 1–19, sem, me-data
  A7b-09, coordinator row 4.2, sync A10d-09, docs-guides A8b-08 / A10d-19 / A4b-13, shared-build rows).
- `scripts/ops/check_handoff.py` at 07:39: all 131 names in HANDOFF.md exist (19 scripts parse); all 198 in the tracker,
  the status report, README.md and CLAUDE.md. The places `scripts/ops/record_release.py` rewrites still match once.
- CLAUDE.md: no change needed (its facts hold; no rule touched).

## Left (partly) — who does it
- **A10c-16**: `docs/KG_PIPELINE.md:50` still says 50,889 stage 4 files (50,933 at `4dae31fe`) — docs-guides,
  `requests/docs-guides--docs-records--A10c-16.md`, unanswered at 07:35. (RELEASING.md's "about 7 GB" is done.)
- **A10d-14**: HANDOFF §6 table row "perf" still credits release 12 with what went live in release 11; §11 if wanted —
  the coordinator, `requests/coordinator--docs-records--A10d-14.md`.
- **A10d-15**: HANDOFF §6 still carries the 22:20 wave's working notes ("Hand-back ≈ 01:35–02:05", "discover.mjs in
  progress", "If this session ends before they report …") — the coordinator, `requests/coordinator--docs-records--A10d-15.md`.
- **Deferred, A10d-29**: the hand-over proven by a clean session on another account after the audit build (plan in
  tracker row 17.8). **Needs the owner, A8b-16**: rests on decision 1 (repository private); history is never rewritten.

## Other open requests written by this package
- `coordinator--docs-records--A10e-13.md`: two lines of HANDOFF §5 — songs "no stage 4 exists" → "none yet: planned
  upstream"; "Source watched … last move e08b4597e" → the source moved at 04:43 (`3026e50e`, the 44 waiting letters).
  (I put the first into §5 by mistake at 07:27 and took it out before 07:30; §5 is as the coordinator left it.)
- `upstream--docs-records--A10e-13.md`: `docs/UPSTREAM_REPORT.md:355` pastime figures (15,810 in 99 books → 19,106
  chapter files in 83 books, from the source's intake report at `e08b4597e`).
- Answered: release-ops A10d-08 (LOVABLE_BRANCH guard), A10d-13 (savepoint merge), A10c-16 (RELEASING 7 GB);
  docs-guides A10d-13 (DATA_PIPELINE "Automation").

## For the coordinator (found while checking)
- **A sync is due**: the source added the 44 waiting letter extractions at 04:43 on 6 Dec (`3026e50e`); stage 3 unchanged.
- **A release today would stop twice before the browser stages**: at "data check" (release-ops: stale shipped data at
  07:20 — index, graph, coverage, kg, search, sem) and at "links": `scripts/qa/links.py` at 07:19 found 111 broken
  references among 865,367 — person links on `public/kg/asked/*.json` (generated 21:11 on 5 Dec) to people that the
  people index rebuilt at 06:58 no longer lists (e.g. `devotee-or-guest`, `mauritius-man`): regenerate the digest.
- The new GitHub workflows (App checks, Live watch) are pushed (06:59) but had not run at 07:17; the live watch's first
  scheduled run is at about 08:17 UTC.
- Decision lists: HANDOFF §8, the tracker's open decisions and STATUS §6 now carry the same 18 items (two items numbered
  13 in §8 were merged into one: letters and the people named in them, incl. where a letter was sent).

## Done (marked fixed) — where
- Tracker: top block (A10d-02); rows 1.1, 1.2, 5.2 (A1a-13, A1b-13); 1.3, 1.7 (A4a-16, A4a-17); 2.4 (A10a-07); 3.1,
  3.2, 4.1 (A3a-14, A3a-04, A2b-06); 3.3, 3.4, 6.3 (A3b-06); 4.2 (A2a-17, A2a-28; coordinator's request: 15,661 / 1,937);
  4.3 (A2b-05); 8.3 (me-data's A7b-09); 12.3, 17.4 and decision 4 (A10d-13); 12.5, 17.2, 17.3, 17.6, 12.1, 12.7
  (A10d-17); 12.6, 12.8, 17.1, 17.7 (release-ops items 9, 16); 13.6 and the songs line (A10e-13); open decisions 1, 13,
  15–18; and the rows named in the marks of A2a-19, A2b-07, A4b-11, A5a-13, A6a-39, A6b-02, A7a-19, A7b-29, A8b-28,
  A9a-09, A9c-15, A9d-26, A15-18, O-09.
- HANDOFF: §2 (branches, sizes, layout rows for `.github/workflows/` and `releases/`), §3 (doctor first; branches incl.
  the Lovable clone on `main`, which the release now enforces — A10d-08; shallow clone; source watch), §4.1–§4.4 (the
  stage list without counts incl. data check, switches, Going back, verify_live and the live watch, edge check,
  `releases/<n>.json`, the watch's output, `privacy.json` named so the checker passes, the smoke list — A10a-04), §7
  (items 1–3, 5 — A10d-15 mine, A10e-13), §8 (items 1, 4, 13, 16, 17), §9 (what GitHub runs — A10d-13; search by
  meaning's data after the sync — sem's request), §10 (rows).
- STATUS: §1 (A10d-06, A10d-16), §2 rows, §3, §4, §5, §6 = the owner's decision table (A10d-28), 18 rows.
- README: run-locally order, guide tables, "Refresh the data" (A10d-20, A10d-19).

## Second run (07:55 UTC – …)

Second builder of this package: brings the tracker and the status report up to date with what the audit build has
delivered, from the hand-backs, each statement checked against the code or the data. Scratch:
`/tmp/claude-0/s/770239987828/scratchpad/w5/docs-records2`. Audit work is written "in the tree, not yet released"
(release 14 is live; release 15 is being prepared). The coordinator's data run (source sync + rebuild) holds the lock
from 07:49: figures from `public/index` / `public/kg` are counted after it, or the state counted is named.

State at 07:58: started; 16 packages handed back (talks-text, language, timeplace-places, kg-catalogs, kg-generator,
index-a, songs, me-data, pipeline, shared-build, qa-smoke, qa-flows, release-ops, docs-guides, upstream, fidelity).
Register at 08:07: 23 handed back (also talks-ui, reader-books, home-journeys-network, palette, sem, kg-atlas, me-page,
design-ui; timeplace-places' hand-back says done at 07:50, the register still lists it running).

Folded into `docs/FEATURE_TRACKER.md` so far (each statement checked in the code or counted in the data; the time of
each count is written beside it):
- **songs** — rows 11.1, 13.1–13.6: the 916 stanzas that show Śrīla Prabhupāda's translation counted with the page's
  own `src/features/songs/parse.ts` over all 1,566 songs (07:58); the song index is 9 files (07:59); the fidelity check
  of the songs run again here (08:00: 1,566 files, 23,816 texts, 0 differences).
- **talks-text** — row 11.5: faults live in release 14 (A12-01, A12-05, A12-08) and the fix in the tree; the talks
  fidelity check run again here (08:04: 13,212,027 words, 0 missing, added or moved).
- **language, index-a** — rows 1.2, 5.1–5.3 (whole word pages, plain meanings, Devanagari); row 5.2's known fault
  still stands (śloka files unchanged since 18:56 on 5 Dec; 917 entries end in a speaker line, 08:03).
- **reader-books** (A10c-03) — "402 sections of 18 books" (data bullet, rows 6.1, 10.5) and row 11.7: 334 numbered
  chapters (343 files) and 59 other sections, counted in `public/index/books.json` (08:02).
- **shared-build** — row 10.5 (the robots file in the tree; live in release 14 is the old one).
- **timeplace-places, index-a (A3b-09)** — rows 3.3, 3.4 (112 places, 100 on the map, 12 country / state / district
  entries without a point: `places.json` of 06:58).
- Row 2.3: an unescaped `|` broke the table (now `\|`); both records' tables checked by program after each batch.

Later (08:07–08:25), from the hand-backs of palette, reader-books, home-journeys-network, talks-ui, me-data, me-page,
kg-atlas, kg-catalogs, kg-generator, sem, design-ui, qa-smoke, qa-flows, release-ops, pipeline, fidelity, index-a,
shared-build, and — after the coordinator's note of 08:16 — explore, letters-people, shared-text and sync: rows 1.1,
1.3, 1.4, 1.6, 2.3–2.5, 3.2, 3.6, 4.1–4.3, 6.2–6.4, 7.1–7.5, 8.1–8.4, 9.1–9.3, 10.2, 10.3, 11.3, 11.5–11.8, 12.1,
12.3, 14.1–14.5, 14.7, 14.9–14.11, 15.1–15.5, 15.7, 16.2, 16.3, 16.5, 17.1, 17.3–17.9, the data line of the summary
block, and the tracker's change log (08:25). `docs/STATUS_REPORT.md`: §1 (data, tests, the audit build), §2 rows 1.3,
3.3, 3.4, 4.2, 4.3, 6.3, 6.4, 8.1, §3 (songs, knowledge layer), §5 items 2 and 7 — the "As of" line and the sentence
naming the live release untouched.

Counted or run here, after the data run's part 1 (`fa88b43`; index of 08:05, coverage 08:07, digest 08:11):
- `public/index/figures.json`: 40 figures (songs counted; 32,705 = 20,301 + 3,854 + 6,582 + 402 + 1,566); books: 334
  chapters, 41 other sections, 18 heading-only files = 402; places 112 = 100 towns + 12 region names; versesCited 2,313.
- `public/index/unresolved.json` (06:58): 271 references, 2,472 places, 1,693 texts (row 2.3).
- Link code in stage 3 (08:17): as shown 1,697 links in 1,128 files; stored twice per file, so 3,394 occurrences.
  **shared-text's figure "3,221 links in 1,638 files" was not written**: 1,638 is the number of verse and book files
  that contain "[[" at all — 526 of all 1,654 such files hold no link but bold bracketed notes ("**[[When he was …]").
- `public/index/stage4/summary.json` (08:07): 31,139 / 32,705 covered; letters 6,582 / 6,582; empty extractions
  81 files / 80 parts (talks 64 / 63 — one stray copy —, letters 3, chunks 14); `scripts/validate_coverage.py` OK (08:20).
- `public/kg/build_report.json` (08:11): 31,541 files, 359.0 MB, 398.9 MiB on disk (240.7 MiB in release 14 —
  for the coordinator: the hosting must take it); claims with a passage 329,829 / 343,071; asked 16,885 (wording
  8,045 / 3,415 / 5,425); `validate_kg.py`: ALL CHECKS PASSED (08:15).
- `scripts/qa/links.py` (08:22): 1,405,238 references, none broken. Fidelity, all PASS: songs 08:00, talks 08:04,
  prose 08:09, letters 08:19, verses 08:23. `flows.mjs --list` (08:23): 276 flows over 77 rows.
- Marked fixed (mine): A10c-16 (KG_PIPELINE.md regenerated, 50,977 files), A10d-14, A10d-15 (HANDOFF §6/§11 checked).

Not yet folded in (packages still running or handed back after 08:24): search (handed back about 08:24), and the
running ones — reader-verse, timeplace-days, kg-panel, index-b, gate-client, lock-server, highlights, provenance,
shell-header, shell-features, design-css, upstream, ask, plans. Not yet applied: sem's request to `docs/SEM_NOTES.md`
(its figures wait for the meaning index of part 2 of the data run).

## Second run, continued on the second account (08:47 UTC – …)

Builder on the second account (branch `claude/sleepy-bell-pi9hjz`); scratch
`/tmp/claude-0/s/494554464780/scratchpad/b/docs-records/` (helpers `addrow.py`, `addstat.py` — append to a table row,
re-reading the file each time and checking the column count; `cov.py` — which finding ids of each package the tracker
names; `songcount.ts` — the song English counted with the page's `parse.ts`). Every hand-back file had mtime 08:38
(the branch move), so "changed since" is judged from 08:47 on.

State at 08:56: first pass done.
- **SEM_NOTES**: the notes already held sem's items 1–10 and the additions of 07:53 with the figures of the set built
  08:25:21Z. Checked against `public/index/sem/manifest.json` (rail 880 files — v 554, t 130, l 188, b 8 —, 31,085
  works, largest `rail/t/7606.json` 89,188 B; 1,167 files, 39.8 MB; 286 listed; 21 neighbour files; first query
  4,940,985 / 3,010,579 B; on_map 51,706; the §6.1 table and the citation figures = `eval`). One sentence of §12
  corrected (the coordinator's run has happened). Answered in `requests/docs-guides--sem--SEM_NOTES.md`.
- **Rows named by the coordinator**, checked in the data: 4.2 — `qa/index.json` total 15,661, 1,937 distinct talks,
  `lectures.json` 2,036 with the flag; "19 answers" already reads 0; the "remark, not a question" figure recounted:
  1,537 (rule: no "?" at the end, closing quotes and brackets aside; 1,532–1,539 by other rules; 1,538 at 07:37).
  10.5 — `public/robots.txt` is `User-agent: *` / `Disallow: /`, listed in `lovable/apply_overlay.mjs`. 13.1–13.6 —
  `public/index/songs/` 9 files; `verse_authority.json` 1,144 verses; `by_verse.json` 94 songs / 1,141 verses; the
  English of all 10,918 stanzas counted again with `parse.ts` (08:55): own 9,965, Śrīla Prabhupāda's translation 916
  (15 songs wholly, 40 in part), author 13, none 24 — as written. 15.2 — `stage4/summary.json` (08:07:15Z): 31,139 /
  32,705, parts 51,801 / 53,532, 50,977 files, empty 81 files / 80 parts, lectures 64 / 63, letters 3, prose 14.
- **Folded into the tracker** (each with what was checked): reader-verse (1.1, 1.2, 1.5, 2.1, 2.2; `citecounts.json`
  BG_2_13 = 858, `source_notes.json` 61 entries), timeplace-days (3.1, 3.2, 3.5, 3.6; `LAST_DAY`, `/period/:range`,
  8 flows; the small day files not yet in `public/index`), kg-panel (14.6, 14.8), index-b (2.1, 4.1, 4.3, 11.5, 11.6;
  figures of the index of 08:05, not index-b's 06:58 ones where they moved: xref entries 50,365, Bg. 18.66 1,376,
  people 2,308, network 523 / 2,459, toSlugs 315, postscript example 1,468 words, categoryRepaired 276), lock-server
  (12.8, 16.1, 16.4; `docs/owner/0005_lock_rules.sql`, `supabase/tests/`, `ATTEMPTS_PER_MINUTE = 30`, the frame and
  permissions headers), provenance (9.1, 9.2, 9.4; `changelog.py check` exit 0 at 08:51), shell-header (11.3; 16 flows),
  shell-features (1.7, 3.2; 370 stays, 3,705 = 3,854 − 149), design-css (1.6, 10.2, 10.3; the diacritics font files,
  `--control`), search (6.1; `vani-table.json` 08:19, 52,624 records by kind), release-ops (17.7; the stages in
  `release.sh`).
- **Status report**: §1 (flows 281 over 77 rows at 08:53; 33 of 43 packages handed back), §2 rows 1.1, 1.5, 1.7, 2.1,
  2.2, 3.1, 3.2, 3.5, 3.6, 4.1, 6.1, 9.1, 9.2, 9.4, 10.2, 10.3, §3 rows access lock, design system, release tooling.
- Change log of the tracker: entry of this run.

Still to fold (running at 08:53): timeplace-days (third run), design-css, upstream, qa-flows, ask, plans; index-b and
lock-server are "running" in the register but their hand-backs say finished.

Later in this run (to 09:00):
- shell-features second session (A13-25, the lens in a link) → rows 3.2 and STATUS 3.2; shell-header second session
  ("Talks & Letters", framer-motion out of the frame) → 11.3; lock-server second run (188 server checks, 119 database
  checks, 61 failures without 0005, public head on every address, edge-cache version) → 16.1, 16.4, 17.7, STATUS
  access-lock row; timeplace-places second run (journeys open at `?at=`, A3b-30 fixed) → 3.4, 6.3; upstream final run →
  17.6 (`check_source_errata.py` at 09:00: every listed place still in the mirror); 17.6's stale KG_PIPELINE sentence
  corrected.
- Pastime corpus figures (upstream's answer of 08:57, checked in the source clone at `de5f924fa`, lines 5, 216, 227):
  16,564 chapter files in 108 books, 25,518 episodes — tracker open decision 18, HANDOFF §7 item 5, §8 item 18.
- Row 17.5 had an unescaped `|` (`approved|admin`) that split the table: escaped.
- **Stopped at 09:00** on the coordinator's call for the report, before the 60 minutes of watching: not yet folded —
  the second runs of talks-ui, letters-people, reader-books, home-journeys-network, search, palette, me-page,
  highlights, design-ui, shared-text, shared-build, index-b (restarted about 08:58), and timeplace-days (third run),
  design-css, qa-flows (8.1-time flake fixed, 08:52), ask, plans (in progress). Release 15 was being run at 08:45: when
  it is published, "in the tree, not yet released" in the rows means "live in release 15" for what its cut holds.
