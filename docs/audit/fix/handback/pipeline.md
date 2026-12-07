# Hand-back — package pipeline (coverage pages, knowledge-file pages, raw-file viewer, coverage generator)

Status: work done 6 Dec 2026, last entry 07:26 UTC. If you take over: `python3 scripts/audit/slice.py pipeline --open`.

## Done — every finding has a status line (docs/audit/fix/status/pipeline.jsonl)

fixed 16 · partly 5 · upstream 2 · deferred 1 (24 findings)

| id | status | what |
|---|---|---|
| A8b-02 | upstream | E-mail addresses (378 files, 2 addresses, only `source_record.input_file_trace.input_file_supplied_by`) withheld on screen, in Copy and in Download (`src/features/pipeline/redact.ts`, new); Download always saves the viewer's own text (A15-13); the Data files page's "Try it" masks every response (`s4MaskEmails`, 2 lines in provenance's `OpenData.tsx`, notice sent); the data proxy withholds them too (lock-server, on request); the generator masks any address before writing. Proof: `node scripts/check_stage4_privacy.mjs` (new; OK at 07:09). The source must replace the value; history/visibility is the owner's (A8b-01). |
| A10c-01 | fixed | No machine path: `KCKE_STAGE4_FALLBACK` has no default; the quarantine list comes from the sync's record `data/stage4_quarantine.json` (source `record`, with commit), else is carried over unchanged (`carried: true`). On request: build_kg.py (kg-generator), BUILD_BRIEF.md (docs-guides), build_all key + check (index-a) — all done. |
| A10e-07 | upstream | Versions table: "Version string written by the extraction", "Prompt named in the file" ("not recorded"), a "Made" date-range column, and a sentence that the string does not identify the prompt. Source must stamp the prompt file + hash. |
| A9b-15 | fixed | Items table body is `role=rowgroup`; table owns only rows / row groups. |
| A6a-17, A6a-18 | fixed | List search: other scripts match nothing ("Nothing matches"); dates found as shown ("2 December 1974"). |
| A6a-21, A6a-29 | fixed | "Study notes" only when the files hold a record kind the notes show (exactly the 15 empty units lose it); a song with no file planned says so everywhere. |
| A6b-12 | fixed | Titles as on the reading pages: verse ranges ("SB 5.16.13–14", generator field `e`), "Īśo Invocation", chapter titles without numbers, front matter by section ("Foreword"), one full stop after an id. |
| A10a-10 | partly | Knowledge-file page tab: title · date · "Extraction coverage". Left: knowledge view (kg-panel) and embed frame (shared-build) — requests sent, not answered yet. |
| A6a-20 | fixed | "64 files in 63 talks", "75 files in 79 talks", "21 files in 20 book chapters" (generator `flagged`). |
| A6b-07 | partly | summary.json: `empty` (files, 81) and new `emptyParts` (parts, 80). Left: docs/STAGE4_LINKS.md sentence (docs-guides, told; not changed yet) and tracker row 15.2 (coordinator). |
| A6a-28 | fixed | /stage4 → /pipeline, /stage4/<kind> → its list. |
| A6a-10, A6a-11, A6a-09, A7a-33, A6b-09 | fixed | Wide unknown-collection page; every month of the Table view a link; dashboard says why files outnumber texts; songbook names not cut; a line that quoted text in a file is the extractor's copy. |
| A6a-14 | fixed | Decimal sizes everywhere: coverage pages (`s4Bytes`) and, on request, /source (provenance) — "675.2 MB" on both. |
| A6a-24 | partly | 44 px touch area for the status link on phones. Left: placement on phones (reading pages, ruling D32). |
| A6a-35 | partly | Waiting letters link to /letters?kl=none. Left: the reverse link (letters-people, request sent); last-sync line and CSV (plan in the status line). |
| A6b-13 | fixed | `scripts/validate_coverage.py` (new): recounts from disk, exit 1 on any difference; build_all now runs it after coverage (index-a). |
| A6b-14 | partly | Stage 4 quarantine shown from the sync's record. Left: stage 3 left-out folders — the sync writes `excludedFolders` into both SOURCE records from its next run; then a few lines in build_coverage.py + Maintainers.tsx (plan in the status line). |
| A6b-17 | deferred | Plan: 12-hex SHA-256 column from data/stage4.SHA256SUMS.txt in the detail shards, shown per file. |

Also done on request (provenance, A6a-34): the Technical details of /pipeline show the newest stage 4 sync's
`unexpected` list with provenance's `NeedsALook` (nothing today: no entry has one yet).

Generated data: `public/index/stage4/` re-made at 06:50 (223 files changed: 219 verse shards gain `e`, 1 prose shard +
prose.json labels, summary.json `flagged` / `emptyParts`, orphans.json quarantine from the record). Re-run at 07:24
through `build_all.py --only coverage` after index-a's new key: 0 written, 503 unchanged; `coverage.check` ok recorded.
`node scripts/check_stage4_privacy.mjs` OK (07:09).

Tests: `scripts/qa/flows/audit-pipeline.mjs` (new) — 15.4-raw-withheld, 15.4-names, 15.4-notes, 15.3-list,
15.3-addresses; all pass on a production build of 07:13, as do 15.3-coverage, 15.5-marker, 15.5-markers and
audit-prov-open-data. Type check of the whole tree: 0 errors (07:12).

## Requests

- Sent: lock-server (A8b-02, done), sync (A8b-24 patterns; A10c-01/A6b-14, answered), index-a (A6b-13 + quarantine
  key, done), kg-generator (A10c-01, done), provenance (A6a-14, done; A8b-02 notice of the OpenData edit), kg-panel and
  shared-build (A10a-10, open), letters-people (A6a-35, open).
- Received and answered: lock-server A15-13 (done), docs-guides A6b-01 (`--doc` not built; changes listed), provenance
  A6a-34 (done), sync A10c-25 (done).

## For the coordinator

- Release: code + `public/index/stage4` + two new scripts (`scripts/check_stage4_privacy.mjs`,
  `scripts/validate_coverage.py`) + the flow file. `data/stage4_quarantine.json` is the sync's file.
- Tracker row 15.2: "64 segment files are empty extractions" → "63 talk segments (64 files with one stray copy)".
- Owner: A8b-02 at the source (replace `input_file_supplied_by` upstream; history/visibility decision A8b-01).

## Partly-done pass (third account, from 2026-12-07 05:45 UTC)

| id | new status | what |
|---|---|---|
| A10a-10 | fixed | Checked the answers of kg-panel and shared-build on a production build: knowledge view and embed frame tabs carry the date ("Room Conversation · 25 March 1968 · Knowledge", "… · 16 July 1968 —"). |
| A6b-07 | fixed | docs/STAGE4_LINKS.md (docs-guides) and tracker 15.2 (docs-records) now name both bases (81 files / 80 parts; 63 talk segments, 64 files). |
| A6a-24 | fixed | Phone: the talk's "More about this talk" sheet gets "Knowledge file and status" (44 px) → `/stage4/l/<id>` (7-line edit in talks-ui's `src/features/lectures/TalkMore.tsx`); the line itself stays at the foot (D32). |
| A6a-35 | fixed | Dashboard line "Latest sync of the knowledge files: <day, time UTC> — n files added; total" (`LastSync`, changelog_stage4.json); "Download this list (CSV)" on every coverage list (the rows shown; knowledge counts labelled "AI-extracted, pending review"). |
| A6b-14 | fixed | `build_coverage.py` copies the SOURCE records' `excludedFolders` into `summary.json → source.notMirrored`; `Maintainers.tsx` prints one line per left-out folder (stage 3 `_repair_backup` 3 files, `lectures/_archive` 1,119; stage 4 `_quarantine` 20). **Needs the coordinator's data run** (coverage; scratch run: only `summary.json` changes, validator OK). |
| A6b-15 (release-ops) | fixed | On request: `SourceLook` on /pipeline — "Source looked at <syncedAt UTC>: head <9> (<headDate>); the texts are mirrored from <9>." from `/corpus/SOURCE.json`. |
| A8b-24 (sync's) | needs-owner | Viewer part built here: `redact.ts` withholds every `hideKeys` value of `public/index/privacy.json` and every user name in a local path, besides e-mail; `RawJson.tsx` fetches the list; the note names what kind was withheld. `scripts/check_stage4_privacy.mjs` extended to prove it (user folders, private keys, generated data searched for user folders; `--privacy`). |

Checks: production build (Chromium), flows 15.3-sync-line, 15.3-csv, 15.4-raw-private, 15.5-talk-more (new, in
`scripts/qa/flows/audit-pipeline.mjs`) and 15.3-list, 15.3-coverage, 15.3-addresses, 15.4-names, 15.4-notes,
15.4-raw-withheld (its "nothing withheld" control now allows the private keys' values), 15.5-marker(s) — all pass desktop
and 375 px. `node scripts/check_stage4_privacy.mjs` over the whole mirror: stage 4 and viewer OK (378 e-mail files, 7,727
user-folder files, 46,801 files with private-key values, nothing left); **exit 1 on one line of generated data**:
`public/kg/build_report.json → overrides.folder` is the absolute path of the building checkout (`/home/<account>/…`) —
request `kg-generator--pipeline--A8b-24.md`. The whole check now takes ~30 min under load (it redacts ~47,000 files instead
of 389); a single folder: `--stage4 data/stage4/<folder> --skip-generated` (prose: 1 min). `npx tsc --noEmit -p .`: 0 errors.

Foreign files: `src/features/lectures/TalkMore.tsx` (talks-ui, 7 lines). Requests: `kg-generator--pipeline--A8b-24.md`
(new); answered `pipeline--release-ops--A6b-15.md`, `sync--pipeline--A8b-24.md`.
For docs-guides: `docs/STAGE4_LINKS.md`/`DATA_PIPELINE.md` may still say the raw viewer withholds only e-mail addresses.
