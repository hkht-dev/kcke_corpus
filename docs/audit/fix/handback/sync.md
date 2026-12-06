# Hand-back — package `sync` (bringing in the source)

Running record, kept current while the work goes on. If this builder stops, the next one starts from here.

## State (6 Dec 2026, 06:52 UTC)

- Read the briefs, the 12 findings and the requests `requests/sync--search--A10c-07.md` (answered),
  `requests/sync--pipeline--A8b-24.md` (answer pending the real counts below).
- Fixed: A10e-06 (known top-level folders; an unknown one stops the sync before anything is copied, exit 2),
  A10e-08 (deletion limits per collection and for emptied folders), A8b-15 (workflow hardening, schedule off by default).
- Partly: A10e-04 (id changes recorded; requests to kg-generator, kg-atlas, upstream), A6b-04 (record format; the real
  record is rewritten by the next sync), A10c-25 (quarantine record written; requests to pipeline, kg-generator),
  A10c-08 (workflow; owner: token, branch, `SYNC_SCHEDULE`; release-ops: dispatch trigger), A10d-09, A10e-12, A10e-21
  (requests to release-ops and docs-records).
- Deferred: A10e-14 (plan in its status line).
- In progress: A8b-24 — the privacy check is built and tested on scratch; waiting for a read-only count over the real
  stage 4 mirror to set the two accepted cases in `scripts/privacy_allow.json`.

Scratch folder: /tmp/claude-0/s/770239987828/scratchpad/w5/sync (scratch source `t/srcrepo` built by
`tests/fixture.sh`, scratch targets `t/out*`, privacy test `tests/privacy_test.sh`; originals of my files saved as
`*.orig.*`).

## What changed

- `scripts/mirror_tool.py` — rewritten around the same flow: known-folder check (`KNOWN_FOLDERS`, sub-command
  `folders`), deletion limits, staged placement (`*.sync-tmp`, discarded on any refusal or failure, leftovers removed),
  privacy check of what arrives (`public/index/privacy.json`, never a value; allow-list `scripts/privacy_allow.json`
  by stage/key/kind, optional `distinct` = number of different values accepted there; strict mode), id comparison
  inside changed files, change detail files (`public/index/changes/`), record of upstream's `_quarantine`
  (`data/stage4_quarantine.json`, sub-command `quarantine`), full record format, old format = stale once.
- `scripts/sync_corpus.sh` — pre-flight of all stages before anything is copied, exit 2 = refused (nothing changed),
  plain-name checks of SOURCE_REF / SOURCE_REPO / paths, end summary (paths, id changes, privacy counts).
- `scripts/verify_mirror.py` — also checks that a SOURCE json's `files` equals its checksum list.
- `.github/workflows/sync-stage3.yml` — schedule only with `SYNC_SCHEDULE=on`, actions pinned by commit, expressions
  via env, per-job permissions, swap + `free -g`, sem packages, `PRIVACY_STRICT=1`, validators, starts the verify
  workflows after the push.
- `data/stage4_quarantine.json` — new record, written once here by its generator from the source clone at 4dae31fe7.

## Requests written

kg-generator (A10e-04, A10c-25), kg-atlas (A10e-04), upstream (A10e-04), pipeline (A10c-25), release-ops (A10d-09,
A10e-21, A10c-08), docs-records (A10d-09), docs-guides (A10e-06 … : docs/DATA_PIPELINE.md).

## Not checked / notes

- Nothing was synced into this checkout; every sync test ran on scratch copies. The workflow was not run on GitHub.
