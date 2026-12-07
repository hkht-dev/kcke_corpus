# Hand-back — package `sync` (bringing in the source)

Final record, 6 Dec 2026, 07:07 UTC. Every finding of the package has a status line
(`python3 scripts/audit/slice.py sync`): **7 fixed, 4 partly, 1 deferred.**

| finding | status | what is left |
| --- | --- | --- |
| A10e-06 unknown top-level folder | fixed | — (a new kind of content, e.g. the pastime corpus, needs the owner's entry in `KNOWN_FOLDERS`) |
| A10e-08 deletion limits | fixed | — |
| A10e-21 "want 0" after a sync | fixed | — (release-ops applied the request) |
| A8b-15 workflow hardening | fixed | — |
| A10c-25 quarantine record | fixed | — (pipeline and kg-generator read the repository only) |
| A10e-04 ids not stable | partly | kg-atlas: concept page / saved items read `public/kg/gone.json`; upstream: ask for id maps |
| A8b-24 privacy check | partly | pipeline: `RawJson.tsx` blanks `hideKeys`; owner: confirm the two accepted cases |
| A10c-08 scheduled sync | partly | owner: `SOURCE_REPO_TOKEN`, branch, `SYNC_SCHEDULE=on`; A10c-04 owners; one run by hand → tracker 12.3 |
| A6b-04 record format | partly | the next sync rewrites both SOURCE records (no mirrored file changes) |
| A10d-09, A10e-12 source watch | fixed | — (watch by release-ops 06:54, HANDOFF by docs-records 07:04; the real watch tested on scratch repositories) |
| A10e-14 human review | deferred | plan in its status line (owner decision 5, data contract with the source team) |

## What changed (my files)

- `scripts/mirror_tool.py` — same flow, plus: known-folder check (`KNOWN_FOLDERS`, sub-command `folders`); deletion
  limits per mirror, per collection and for emptied folders; staged placement (`*.sync-tmp`, discarded on any refusal
  or failure, leftovers removed); privacy check of arrivals before placing (patterns = the raw viewer's; report
  `public/index/privacy.json`, never a value; allow-list `scripts/privacy_allow.json` with optional `distinct`; strict
  mode); id comparison inside changed JSON files (renamed / withdrawn / re-assigned / moved); change detail files
  `public/index/changes/<stage>-<time>.json` (pruned with the changelog); quarantine record
  `data/stage4_quarantine.json` (sub-command `quarantine`); full record format incl. `excludedFiles`,
  `excludedFolders`, `collections`; an older record = stale once.
- `scripts/sync_corpus.sh` — pre-flight of all stages before anything is copied; exit 2 = refused, nothing changed;
  plain-name checks of `SOURCE_REF` / `SOURCE_REPO` / paths; end summary (paths, id changes, privacy counts).
- `scripts/verify_mirror.py` — also: a record's `files` must equal its checksum list.
- `.github/workflows/sync-stage3.yml` — schedule only with `SYNC_SCHEDULE=on`; actions pinned by commit; expressions
  only through env; per-job permissions; 8 GB swap + `free -g`; Python 3.13 + the meaning layer's packages;
  `PRIVACY_STRICT=1`; `validate_kg.py --full`, `validate_sem.py --current`; starts both verify workflows after the push.
- New: `scripts/privacy_allow.json` (two accepted cases, counted over the real mirror read only: e-mail in
  `input_file_supplied_by`, 378 files / 2 addresses; user folder in `extraction_cli_version`, 7,683 files / 1 account),
  `data/stage4_quarantine.json` (written once by its generator from the source clone at 4dae31fe7, under the data lock).
- Unchanged: `scripts/ci_commit.py`, `scripts/sync_stage3.sh`. No foreign file was edited.

## Requests

Written: kg-generator (A10e-04 ✔, A10c-25 ✔), kg-atlas (A10e-04), upstream (A10e-04), pipeline (A10c-25 — done in
code), release-ops (A10d-09 ✔, A10e-21 ✔, A10c-08 ✔), docs-records (A10d-09 ✔: HANDOFF wording + two owner
decisions), docs-guides (`docs/DATA_PIPELINE.md`, open). Answered: search (A10c-07: swap), pipeline (A8b-24, A10c-01), index-a (A10c-15:
leave the two documents to a working checkout), provenance (A6a-34: `CL.annotate` kept).

## For the coordinator

- Commit the new files (`scripts/privacy_allow.json`, `data/stage4_quarantine.json`) with the scripts and workflow.
- The next `scripts/ops/sync_source.sh` run rewrites both SOURCE records (older format), writes the first
  `public/index/privacy.json` (a full privacy scan of both stages: ≈ 1–2 min on a calm machine, 16 min at load 85) and
  the first change detail files. Read its summary; exit 2 means refused, nothing changed.
- Owner: `SOURCE_REPO_TOKEN`, the branch, `SYNC_SCHEDULE=on`; confirm the two accepted privacy cases.

## Not checked

- Nothing was synced into this checkout; every sync ran on scratch copies (scratch source built by
  `/tmp/claude-0/s/770239987828/scratchpad/w5/sync/tests/fixture.sh`; `tests/regression.sh`, `tests/privacy_test.sh`).
- The workflow was not run on GitHub (no token; not this builder's to start).

## Partly-done pass (third account, from 2026-12-07 05:45 UTC)

The four `partly` findings, re-read against the checkout of 7 Dec (the coordinator's sync of 6 Dec 07:52 / 08:03 UTC is in).
No sync was run here; the source's new top-level folders (pastimes, songs source layer) were not touched — the sync keeps
refusing an unknown top-level folder until the owner adds it to `KNOWN_FOLDERS` (owner's decision).

| finding | new status | what |
| --- | --- | --- |
| A6b-04 record format | fixed | Both SOURCE records are in the full format since that sync: stage 3 files 32,705 / 675,159,034 bytes, excluded `_repair_backup`, `lectures/_archive` (1,122 files, 23,219,345 bytes, = the reviewer's figure), `excludedFolders`, verified; stage 4 50,977 files, `_quarantine` 20 files; every date in UTC. File counts equal both checksum lists. |
| A10e-04 ids not stable | fixed | All three parts of the suggested fix exist: change detail files (`public/index/changes/stage4-20261206T080338Z.json`), `public/kg/gone.json` (kg-generator) read by the concept page (kg-atlas), the id-map ask in `docs/UPSTREAM_REPORT.md` § 6.13. Follow-up for saved items in My Atlas: new request `requests/me-page--sync--A10e-04.md`. |
| A10c-08 scheduled sync | needs-owner | Everything in the repository is built; left only on GitHub: `SOURCE_REPO_TOKEN`, the branch, `SYNC_SCHEDULE=on`, one run by hand → tracker 12.3 (HANDOFF §8 item 4). |
| A8b-24 privacy check | needs-owner | The viewer part is now built (pipeline, this pass: `RawJson.tsx` withholds the `hideKeys` of `public/index/privacy.json` and every user name in a local path). Left: the owner confirms the two accepted cases in `scripts/privacy_allow.json` or asks the source team to remove them (HANDOFF §8 item 14). |

Foreign files: none in this pass. Request written: `me-page--sync--A10e-04.md`.
