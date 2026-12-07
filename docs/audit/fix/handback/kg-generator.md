# kg-generator — hand-back

Package: knowledge-layer generator and its checks — owns `scripts/build_kg.py`, `scripts/kg/**`, `src/lib/kg.ts`,
`public/kg/**` (through the generator). Second builder, 05:50 UTC – end, 6 Dec 2026 (the first was stopped at 05:36 by
a usage limit; it had changed nothing in the repository — its work was a patched working copy in the scratch folder).

## State (kept current)

- **All 27 findings marked** (`docs/audit/fix/status/kg-generator.jsonl`): fixed 8 · partly 11 · needs-owner 1 ·
  upstream 1 · deferred 6; and **`U2-step1` fixed** (data side; pages: kg-panel).
- **Generator ported** into `scripts/build_kg.py` (06:13, then the talk-speaker fix 06:20–06:28) and
  `scripts/kg/validate_kg.py`; `scripts/kg/pipeline_doc.py` updated; `scripts/kg/merge_candidates.py` new.
- **Requests of other packages built 06:45–07:27** (their findings, answered in their files; they mark them):
  index-a A10c-04 (a rebuild from unchanged sources leaves `public/kg` byte-identical: `fingerprint`); sync A10c-25 and
  pipeline A10c-01 (no typed-in scratch path; plain error when `data/stage4` is missing); sync A10e-04
  (`public/kg/gone.json`: ids no longer published, with successor and day); qa-flows A5b-30 (catalogue chips = rows the
  list shows: 0 of 200 shards differ); index-a A10c-15 (the validator warns when the pipeline document or the census is
  of another build); kg-atlas A10e-02 (`review.json → reviewed`: contract field only — waits for the owner, see "Not
  done"); kg-atlas A5a-26 (`xref` on concept records: not in this wave, plan in the file).
- **Person links in `kg/asked`** (coordinator's question, 07:18): a person id only for a person the index lists with a
  page; the validator fails otherwise — see the section below.
- **No real run by this package** (coordinator's note, 07:04: the coordinator runs `build_all.py` once at the end). The run I
  had queued at 07:01 was withdrawn before it had the lock — nothing was written; `public/kg` is the digest of 5 Dec,
  STALE in `build_all.py --list` (kg, kgcensus, kgdoc). Verified instead on a full scratch build of the final code
  against the index of 06:58, built over a copy of the published digest exactly as the real run will be (`out6/`,
  07:05–07:41, exit 0): **validator ALL CHECKS PASSED, comparison 0 problems, 0 person ids the index does not list**.

## Judgement of the first builder's working copy

Read in full (2,345 lines of diff). Sound in design and kept, with these corrections:
1. **Taken out:** "his own question" by rule (wording found only in a turn labelled Śrīla Prabhupāda). On the full build
   it marked 123 items beyond the reviewed list, and many are plainly questions of others whose words the transcript puts
   inside his turn ("Should I go on, Śrīla Prabhupāda?", "Śyāmasundara: What does that mean?", "How much does this course
   of study cost?"). Only the reviewed list (37 items) sets `own`; the rule only counts (`wording_only_in_his_turn`).
2. **Corrected:** the house wording "Śrīla Prabhupāda" was also applied inside quoted stretches verified as the words of
   the source — source words are never changed.
3. **Corrected:** a cut at a sentence end carries no mark (fine for AI summaries), but words of the source (citation
   quotes, claims in the source's words, questions in the transcript's words) always show a cut "…".
4. **Added:** other names of a concept in `concepts/search.json` (kg-atlas request A5a-07), validator, contract.
5. **Found and fixed (new, 06:20–06:28): the speaker of a talk passage.** The passages took the speaker from the stage 3
   turns as they stand. Read against index-b's rule (`label_kind` of `scripts/build_index.py`), 1,778 of 245,957 stage 3
   turns (2.36 M characters) carry a "speaker" that is no speaker mark — a sentence opening ("But just see", "Kṛṣṇa
   says"), a number, an italic Sanskrit word ("*Māyā-balena*: …"): the passage would have named "Māyā-balena" as the
   speaker of Śrīla Prabhupāda's words. And 4,760 segments (8.8 % of the talk text) begin before their first stage 3
   turn, so no passage could be found there. Now the generator imports index-b's rule (the digest and the talk pages read
   speakers alike; a warning in `review.json` if the import fails); a label that is no speaker mark continues the speech
   before it; the words before a segment's first turn become passages too, cut at the bold speaker marks the stage 3 turns
   left out; they count as his only where the passage before them is his and no paragraph opens with a mark-like
   "Words:" — otherwise "?" (speaker not recorded). Never his words under another name, never another's words under his.
   Counted in `build_report.json → trace.talk_speakers`. Checked on 660000_CC_ADI_03_87_NEW_YORK, 670111_BG_10_8_NEW_YORK
   (guest and Śrīla Prabhupāda now told apart in segments 2–3), 721209_BG_18_67_AHMEDABAD; `--limit 40` build validated.

## How it was checked

- **Full rehearsal of the final code** (`out6/kg`, 07:05–07:41 at load 85–110, exit 0): built with `build_all.py`'s
  arguments against the index of 06:58, over a copy of the published digest (so the swap, `gone.json` and the fingerprint
  ran as in the real run). `scripts/kg/validate_kg.py --full` — ALL CHECKS PASSED; `cmp/compare.py` published → rehearsal
  and 06:25 scratch build → rehearsal — 0 problems each (no key removed, 28,068 concept records and 17,251 search rows with
  the same ids, unit counts equal); catalogue chips = rows in all 200 shards; **person ids in `kg/asked`: 8,685 links to 334
  people, 0 the index does not list** (published digest: 111 to 28); `gone.json` 17 questions; 396.4 MiB on disk, no family
  over its own allowance; talk passages by index-b's rule: 1,728 turns whose label is no speaker mark continue the speech
  before them (1,328 his, 157 another speaker's, 243 "?"), and 6,859 passages now stand before a segment's first turn
  (4,088 his, 1,842 another speaker's, 929 "?"); claims with a passage 314,485 → 329,641 against the 06:25 build.
  Logs: `out6/full.log`, `out6/post.log`, `out6/validate_full.log`.
- Full scratch build of the ported generator before correction 5 (`out2/kg_full`, 06:01–06:25 at load 46–76, exit 0):
  `scripts/kg/validate_kg.py --full` — ALL CHECKS PASSED; `cmp/compare.py` old digest vs new — **0 problems, every change
  additive** (no key a page reads removed; manifest unit counts equal; 28,068 concept records, same ids; 17,251 search
  rows, same ids).
- Programs over the new data, per finding: catalogue counts = file contents, 0 identifier titles, 0 repeats (A5b-02);
  0 ids or cut names in story casts (A5b-15); 0 placeholder chips (A10e-09); "Prabhupāda" without "Śrīla" in catalogue
  texts 3,908 → 5, all five words of the source or another person (A5b-05); quoted stretches kept/dropped and six read by
  hand (A5b-01); no catalogue text ends mid-sentence without a mark (A5b-04); label figures with the review's tool
  (A5a-10); asked: `own` 37, Rome item no longer under Nitāi, `w` 7,844 / 3,323 / 5,718 (A2a-26, A5b-07).
- Scratch tests: an unknown stage 4 folder is reported (A10e-05); an interrupted run leaves the old output untouched
  (A10c-05); an approved merge group merges and writes redirects, validator passes (A5a-09/28).
- Reproducible output (A10c-04): two `--limit 40` builds of the final code into one folder with `PYTHONHASHSEED=1` and `=2`
  → the second says "unchanged", `diff -r` byte-identical, report and `gone.json` included (`out5/run_twice.sh`).
- `gone.json` (A10e-04, `out5/gone_test.py`): the published digest against the full scratch build → 17 questions gone (the
  14 reviewed "no questions" + 3), 0 concepts, 0 units; a synthetic sync record (renamed → `replacedBy`; re-assigned only
  when still published); a `--limit` build is not compared with a full digest; an id that comes back leaves the list.
- Catalogue chips (A5b-30, `cmp/chips_vs_rows.py`, the page's own `rowsOf` rule): published digest 26 shards differ (the
  figures qa-flows found), full scratch build 0 of 200.
- `npx tsc --noEmit`: 0 errors after the contract additions (06:57).
- Scratch folder: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/` (`out6/` the full rehearsal, `out2/` the
  06:25 full build, `out5/` reproducibility and `gone.json` tests, `out7/` a `--limit 40` build against the index of 06:58,
  `cmp/` comparison and checks — `compare.py`, `chips_vs_rows.py`, `person_ids.py` —, `spk/` speaker scans, `marks/`).

## What it costs (size of `public/kg`)

Full rehearsal: **396.4 MiB on disk** (du), 356.5 MB of bytes, 31,497 files — **was 241 MiB / 214 MB**; total
allowance 456 MiB (per family: verse units 140, talk units 112, letter units 56, chapter units 14, concepts 48, catalogues
50, asked/timeline 32, rest 4). Where the growth is: unit files +120 MiB (each part keeps more of the extraction — talk
segments 4,300 bytes instead of 2,300 — and carries its passages, ids, tiers, review priorities), catalogues +23.5 MiB
(more entries: questions 21,010 → 33,854, analogies 11,929 → 19,863 …, ids and passages), concepts +11 MiB (search other
names, `same`, claim passages). Per page it stays small (a verse file ≤ 12 KB, a talk part ≤ 4.3 KB; `asked/all.json`
2.79 MB as before; `concepts/search.json` 1.16 → 1.54 MB, 413 KB gzip). The cost is in the repository and the release:
+155 MiB of generated JSON in the next data commit, and the data pin moves (cold edge cache once). **For the coordinator /
owner:** confirm the 456 MiB allowance (or lower `ALLOW_MB` / `UNIT_BLOCKS` / `PART_BUDGET` in `scripts/build_kg.py`
and rebuild).

## For the coordinator's `build_all.py` run

- Run **kg, kgcensus and kgdoc** as `build_all.py` defines them — nothing extra to pass. kg needs the index of 06:58 (it
  reads `public/index` and, since 06:25, imports `label_kind` / `clean_label` from `scripts/build_index.py`).
- kg took 34 min in the rehearsal at a load of 85–110 (map phase 26 min; about 1 min on a quiet machine), the parent up to
  1.2 GB resident, the four workers about 80 MB each. It writes `public/kg.tmp/` and swaps it in only when complete: if it
  stops or is **over the total allowance (exit 2)**, `public/kg` stays as it was and the build report names the family
  that grew.
- What the first run changes: `public/kg` 241 → ~396 MiB on disk (the U2 data; allowance 456), the new `gone.json` lists the
  17 questions that are no longer published, `docs/KG_PIPELINE.md` and `scripts/kg/raw_census.json` are written anew.
- `build_all.py` runs `search` and `sem` between `kg` and `kgcensus`/`kgdoc`, and a failing builder stops the later ones
  (in index-a's run of 06:51 `search` announced it needs ~7 GB and index-a stopped it). If that happens, run
  `python3 scripts/build_all.py --only kgcensus,kgdoc` after it; until then the validator warns that
  `docs/KG_PIPELINE.md` and `scripts/kg/raw_census.json` describe another build (A10c-15; a warning, not an error).
- After it: `python3 scripts/kg/validate_kg.py --full` (exit 1 on any error). A second `build_all.py` run with nothing changed
  leaves `public/kg` byte-identical (`fingerprint`), so the data pin does not move.

## Person links in `kg/asked` (coordinator's question, 07:18)

`scripts/qa/links.py` fails on the **published** digest with 111 references to 28 person ids (banker, buddhist-monk,
cid-chief, devotee-or-guest, ghosh …) — that digest was built on 5 Dec against the old index (2,342 people); the index of
06:58 lists 2,308. The generator names a person only when the speaker label matches a person the talk's `sp` list (index
`lectures.json`) names; since 07:18 it also requires that the index lists the person (`people.json`) **and** has the page
file (`people/<slug>.json`) — links.py's own rule — otherwise the label stays plain text (`whoSlug` null). Against the index
of 06:58 the extra condition changes nothing (all 821 speaker ids of `lectures.json` are listed with a page): a `--limit 40`
build with it over one without it says "unchanged". `scripts/kg/validate_kg.py` now fails on a person id the index does not
list (tested by injecting `devotee-or-guest`: exit 1). Program: `cmp/person_ids.py KGDIR INDEXDIR` (asked items, `all.json`
and `index.json` people). **Result on the full rehearsal `out6/` (index of 06:58): 8,685 person links to 334 people,
0 the index does not list; `all.json` and `index.json` people 334, all listed.** So `scripts/qa/links.py` should pass for
`kg/asked` once the coordinator's `build_all.py` run has re-made the digest (links.py reads `public/` only; not run on
`out6`).

## U2 step 1 (roadmap)

Built in the data: every item keeps its stage 4 id (611,757 of 611,758), the passage of the source it rests on (claims
329,641 of 342,883; `ps`/`p` in unit files, `at` on catalogue entries and concept-record claims), its tier where it differs
from its unit's, and its review priority (`pr`); `vb: 1` marks claims that are the words of the source (13,676);
`review_critical.json` lists the 1,073 critical claims with their passage. Contract in `src/lib/kg.ts`. Pages: request
`requests/kg-panel--kg-generator--U2-step1.md`.

## Requests answered (in their files)

index-a A10e-01 (authorship list: tier, left out of catalogues and records, `by`/`byNote`, code differences) · kg-panel
A5a-05 (`rec` on chips: 56,927 without a record) · kg-atlas A5a-07 (fifth element `otherNames`) · kg-catalogs A2a-26
(`own` from the reviewed list, `whoIx −3`), A5b-02 (no identifier titles, no repeats), A5b-15 (cast: labels, never cut,
`extraIds`), A9c-04 (`types`/`people` and three row columns; `kinds`/`years`/`sample`) · letters-people A5b-32
(`asked/index.json → people`). All built. Later (06:45–07:27): index-a A10c-04, sync A10c-25 and A10e-04, pipeline
A10c-01, qa-flows A5b-30 — built; index-a A10c-15 — the validator warns when `docs/KG_PIPELINE.md` or
`scripts/kg/raw_census.json` describe another build (warnings: maintainers' records, never shown to a reader; both fire on
today's `public/kg` until the coordinator's run makes kgcensus and kgdoc); kg-atlas A10e-02 — contract field, the data
waits for the owner; kg-atlas A5a-26 (`xref` on concept records) — not in this wave, plan in the file; kg-catalogs'
three points of 07:36 on A9c-04 (`years` with partial dates, samples file, part naming) — the first two next wave, the
third kept.

## Requests written

- `kg-panel--kg-generator--U2-step1.md` — show passages, `vb` as quotation, ids as anchors, `pr`, `tier`/`by`, `more`.
  **Answered 07:15 by kg-panel: all of it is read** (checked on a production build against `out2/kg_full`); it appears
  with the coordinator's run.
- `kg-catalogs--kg-generator--A10e-03.md` — key saved items and `?pick=` by `id`; `w`/`note`/`own` on question cards; `at`.
  **Answered 07:35 by kg-catalogs:** `own`/`note` built; ids, `at` and `gone.json` not in this pass (plan in the file).
- `kg-atlas--kg-generator--A5a-03.md` — `vb`/`at` claims on the concept page, `same`, redirects; the review page's gap
  table, critical list and `notRead`.
- `upstream--kg-generator--A10e-15.md` — take over `asked.json` / `concept_merges.json`; stage 7 registry; stage 3/4 code
  differences; the stage 3 speaker labels.
- Note in `index-a--index-b--real-run.md`: `build_kg.py` imports `label_kind`/`clean_label` from `build_index.py`.
- Added 07:02 to the kg-atlas and kg-catalogs requests: read `gone.json` for a concept address or a saved item that is not
  found; added to the upstream request: the stage 8 review record (for `reviewed`).

## Foreign files touched

- `.gitignore` (three lines: `public/kg.tmp/`, `public/kg.old/`, `public/pagefind.tmp/`) — A10c-05.
- `scripts/overrides/asked.json`, `scripts/overrides/concept_merges.json` — new files in the `upstream` package's folder
  (as index-a did with `authorship.json`); upstream asked to take them over.

## Not done / not checked

- Sanskrit terms (A10b-17/37), links between passages (A10b-19), the reviewer's record and the standing sample
  (A5a-27, A5b-35), the songs' reader (A10e-18): deferred with plans in their status lines.
- Phrase labels without diacritics (A5a-10): need a reviewed spelling list; merges (A5a-09/28): need a person to approve.
- Human review decisions in `review.json → reviewed` (kg-atlas A10e-02): the contract has the field; nothing is written until
  the owner settles with the source team how `data/stage8/review_decisions.csv` and `item_number_map.csv` come in (a
  read-only mirror or an export beside `data/stage4` — no builder may add either).
- `build_all.py --verify --only kg` (a second full build) was not run; the reproducibility was shown on `--limit` builds.
- Not checked in a browser by this package (kg-panel and kg-catalogs checked their pages on production builds against
  `out2/kg_full`); nothing new shows on the site before the coordinator's run publishes the digest.
- `scripts/build_all.py` (index-a) does not take the data lock itself; real runs use `scripts/ops/with_data_lock.sh`.

## What should be built next

Pages: saved items and `?pick=` by `id` and the `gone.json` notice (kg-catalogs; their plan is in
`kg-catalogs--kg-generator--A10e-03.md`), the passages `at` beside catalogue entries, the review page's gap table and
`notRead` (kg-atlas); kg-panel already reads all of U2 step 1. Generator (next wave, plans in the request files):
`Concept.xref` (kg-atlas A5a-26); catalogue `years` counting partial dates and the question samples in a file of their own
(kg-catalogs, A9c-04 follow-up); `review.json → reviewed` once the owner settles the stage 8 record (A10e-02); Sanskrit
terms per unit with a dictionary section (A10b-17); a reviewed spelling list for concept labels (A5a-10); a second full
build to run `build_all.py --verify --only kg` on a calm machine.

## Partly-done pass (third account, from 2026-12-07T05:45Z)

The 11 findings marked `partly` were taken up again against the **published** digest (data run of 7 Dec 03:35, live with
release 16) and the pages kg-panel, kg-atlas and kg-catalogs built on it in the meantime. Checked on a scratch production
build (`BUILD_COPY_PUBLIC=0 PRERENDER=0`, served by `scripts/qa/serve.mjs` with the real `public/kg`, port 4911) with the
flows `audit-kg-source-words`, `audit-kg-chip-door` (both pass) and Playwright scripts in the scratch folder
`/tmp/claude-0/s/341990495187/scratchpad/b1/pw/`.

| Finding | New status | What |
|---|---|---|
| A10b-18 | fixed | passages carried (329,829 of 343,071 claims) and shown by kg-panel / kg-atlas; a verse opens at the paragraph, marked |
| A10b-36 | partly | verses and letters open at the passage; talks and chapters only at the segment — request `talks-ui--kg-generator--A10b-36.md` (`?mark=` arrival in the talk and chapter readers, then one line in kg-panel) |
| A5a-03 | fixed | `vb` claims set as quotations (unit view, concept page), all others labelled "Summary" with "Rests on" |
| A10b-20 | fixed | review page: gap table (61 rows), priority table, the 1,073 critical claims; per-file gap list on the stage 4 page not built (optional) |
| A10e-10 | fixed | per-family allowance; 399 of 456 MiB, released twice and published; "8 of 19 shown" on the unit view |
| A5b-07 | fixed | **one line added to `src/features/kg/asked/AskedList.tsx` (kg-catalogs' file)**: each card says transcript words / close / summary (`w`) |
| A5b-31 | fixed | every kind of item compared with its source and shown as quotation or summary; `at` beside catalogue entries left as a further step for kg-catalogs |
| A10e-03 | partly | ids published and used as anchors; `?pick=` / saved catalogue items still keyed by a hash — kg-catalogs' files, their plan in `kg-catalogs--kg-generator--A10e-03.md` |
| A10e-19 | deferred | passages, tier and priority carried and shown; Sanskrit terms = A10b-17's plan (three packages) |
| A5a-10 | needs-owner | word rule tried and found unsafe unreviewed (USA → UṢĀ, Tarun Kānti Ghosh, half-corrected names); `merge_candidates.py --spelling` proposes 705 spellings (518 with a point to check) for a reviewer; the generator already applies approved ones |
| A5a-09 | needs-owner | visible grouping live ("Also recorded as"); merges wait for a person to approve (as A5a-28) |

Files changed in this pass: `scripts/kg/merge_candidates.py` (`--spelling`; in merge mode a spelling-only group no longer
keeps its record out of a merge), `src/features/kg/asked/AskedList.tsx` (one line, foreign: kg-catalogs),
`scripts/qa/flows/audit-kg-generator.mjs` (new: `audit-kg-asked-wording`, passes at desktop and `--mobile`), request
`docs/audit/fix/requests/talks-ui--kg-generator--A10b-36.md`. `scripts/build_kg.py` was edited for a test (two counts in
the build report) and **put back exactly**: `build_all.py --list` says kg fresh — **no data run is needed**.
`npx tsc --noEmit -p .`: 0 errors.

Spelling test: a `--limit 40` build into the scratch folder with two proposals approved renamed both records
("Krsna's transcendental loving service" → "Kṛṣṇa's …", "Syamasundara" → "Śyāmasundara"), the same 713 records,
`validate_kg.py` ALL CHECKS PASSED. The 705 proposals are not written into `scripts/overrides/concept_merges.json` (they
change nothing until approved; the reviewer runs `python3 scripts/kg/merge_candidates.py --spelling --write`).

**For the owner:** one decision serves A5a-09, A5a-10 and A5a-28 — who may approve concept merges and spellings (a senior
devotee or the source team); that person fills `approved` (name, date) per group. **For the coordinator:** dispatch
talks-ui / reader-books for `talks-ui--kg-generator--A10b-36.md` and kg-catalogs for parts 1 and 3 of
`kg-catalogs--kg-generator--A10e-03.md` (ids for `?pick=` and saved items; `at` beside entries).
