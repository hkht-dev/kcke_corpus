# Hand-back — package pipeline (coverage pages, knowledge-file pages, raw-file viewer, coverage generator)

Status: work done 6 Dec 2026; record below. If you take over: `python3 scripts/audit/slice.py pipeline --open`.

## Done — every finding has a status line (docs/audit/fix/status/pipeline.jsonl)

fixed 14 · partly 7 · upstream 2 · deferred 1 (A10c-01 last, after the reproduction run)

| id | status | what |
|---|---|---|
| A8b-02 | upstream | E-mail addresses (378 files, 2 addresses, only `source_record.input_file_trace.input_file_supplied_by`) withheld on screen, in Copy and in Download (`src/features/pipeline/redact.ts`, new); Download always saves the viewer's own text (A15-13); the data proxy withholds them too (lock-server, on request); the generator masks any address before writing. Proof: `node scripts/check_stage4_privacy.mjs` (new). The source must replace the value; history/visibility is the owner's (A8b-01). |
| A10c-01 | see status | No machine path: `KCKE_STAGE4_FALLBACK` has no default; the quarantine list comes from the sync's record `data/stage4_quarantine.json` (source `record`, with commit), else is carried over unchanged (`carried: true`) — never "not readable this time". |
| A10e-07 | upstream | Versions table: "Version string written by the extraction", "Prompt named in the file" ("not recorded"), a "Made" date-range column, and a sentence that the string does not identify the prompt. Source must stamp the prompt file + hash. |
| A9b-15 | fixed | Items table body is `role=rowgroup`; table owns only rows / row groups. |
| A6a-17, A6a-18 | fixed | List search: other scripts match nothing ("Nothing matches"); dates found as shown ("2 December 1974"). |
| A6a-21, A6a-29 | fixed | "Study notes" only when the files hold a record kind the notes show (exactly the 15 empty units lose it); a song with no file planned says so everywhere. |
| A6b-12 | fixed | Titles as on the reading pages: verse ranges ("SB 5.16.13–14", generator field `e`), "Īśo Invocation", chapter titles without numbers, front matter by section ("Foreword"), one full stop after an id. |
| A10a-10 | partly | Knowledge-file page tab: title · date · "Extraction coverage". Left: knowledge view (kg-panel) and embed frame (shared-build) — requests sent. |
| A6a-20 | fixed | "64 files in 63 talks", "75 files in 79 talks", "21 files in 20 book chapters" (generator `flagged`). |
| A6b-07 | partly | summary.json: `empty` (files, 81) and new `emptyParts` (parts, 80). Left: docs/STAGE4_LINKS.md sentence (docs-guides, told) and tracker row 15.2 (coordinator: "63 talk segments and one stray file"). |
| A6a-28 | fixed | /stage4 → /pipeline, /stage4/<kind> → its list. |
| A6a-10, A6a-11, A6a-09, A7a-33, A6b-09 | fixed | Wide unknown-collection page; every month of the Table view a link; dashboard says why files outnumber texts; songbook names not cut; a line that quoted text in a file is the extractor's copy. |
| A6a-14 | partly | Decimal sizes on the coverage pages ("5.96 GB"). Left: /source (provenance, request sent). |
| A6a-24 | partly | 44 px touch area for the status link on phones. Left: placement on phones (reading pages, ruling D32). |
| A6a-35 | partly | Waiting letters link to /letters?kl=none. Left: the reverse link (letters-people, request sent); last-sync line and CSV (plan in the status line). |
| A6b-13 | fixed | `scripts/validate_coverage.py` (new): recounts from disk, exit 1 on any difference. Asked index-a to run it after coverage in build_all. |
| A6b-14 | partly | Stage 4 quarantine shown from the sync's record. Left: stage 3 left-out folders need `excluded` with counts in the SOURCE records (sync, request sent). |
| A6b-17 | deferred | Plan: 12-hex SHA-256 column from data/stage4.SHA256SUMS.txt in the detail shards, shown per file. |

Generated data: `public/index/stage4/` re-made by `LOCK_DIR=… with_data_lock.sh python3 scripts/build_all.py --only
coverage` (223 files changed: 219 verse shards gain `e`, 1 prose shard + prose.json labels, summary.json `flagged` /
`emptyParts`, orphans.json quarantine from the record). Checked: `python3 scripts/validate_coverage.py` OK;
`node scripts/check_stage4_privacy.mjs` OK; byte-identical to a scratch run except time fields and the quarantine source.

Tests: `scripts/qa/flows/audit-pipeline.mjs` (new) — 15.4-raw-withheld, 15.4-names, 15.4-notes, 15.3-list,
15.3-addresses; all pass on a production build, as do the older 15.3-coverage and 15.5-marker.

## Requests

- Sent: lock-server (A8b-02, answered: done), sync (A8b-24 patterns; A10c-01/A6b-14), index-a (A6b-13 validator in
  build_all; quarantine record as a coverage input), kg-generator (A10c-01: `SCRATCH_SRC` in build_kg.py), kg-panel and
  shared-build (A10a-10), provenance (A6a-14), letters-people (A6a-35).
- Received and answered: lock-server A15-13 (Download from memory — done), docs-guides A6b-01 (`--doc` not built; what
  changed in the doc's subject listed).

## For the coordinator

- Release needs nothing special: code + `public/index/stage4` + two new scripts (`scripts/check_stage4_privacy.mjs`,
  `scripts/validate_coverage.py`) + the flow file. `data/stage4_quarantine.json` is the sync's file (written 06:41 UTC).
- Tracker row 15.2: "64 segment files are empty extractions" → "63 talk segments (64 files with one stray copy)".
- Owner: A8b-02 at the source (replace `input_file_supplied_by` upstream; history/visibility decision A8b-01).
