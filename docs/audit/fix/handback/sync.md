# Hand-back — package `sync` (bringing in the source)

Running record, kept current while the work goes on. If this builder stops, the next one starts from here.

## State

- Started 6 Dec 2026. Read the briefs, the 12 findings and the requests `requests/sync--search--A10c-07.md`,
  `requests/sync--pipeline--A8b-24.md`.
- Done: A10e-06 (fixed: known top-level folders, unknown one stops the sync before anything is copied, exit 2),
  A10e-08 (fixed: deletion limits per collection and for emptied folders), A10e-04 (partly: the sync records every
  path and the ids renamed / withdrawn / re-assigned / moved inside changed files; requests to kg-generator, kg-atlas,
  upstream).
- In progress: A8b-24 (privacy check on arrival; allow-list `scripts/privacy_allow.json`; answer the pipeline request).
- Left: A6b-04, A10c-25, A10c-08, A8b-15, A10d-09, A10e-12, A10e-21, A10e-14; answer the search request.

Scratch folder: /tmp/claude-0/s/770239987828/scratchpad/w5/sync (scratch source `t/srcrepo` built by
`tests/fixture.sh`, scratch targets `t/out*`; originals of my files saved as `*.orig.*`).

## What changed (so far)

- `scripts/mirror_tool.py` — rewritten around the same flow: known-folder check (`KNOWN_FOLDERS`, sub-command
  `folders`), deletion limits, staged placement (`*.sync-tmp`, discarded on any refusal or failure), privacy scan of
  arrivals (`public/index/privacy.json`, never a value), id comparison inside changed files, change detail files
  (`public/index/changes/`), record of upstream's `_quarantine` (`data/stage4_quarantine.json`).
- `scripts/sync_corpus.sh` — pre-flight of both stages before anything is copied, exit 2 = refused (nothing
  changed), end summary with every changed/removed path, id changes and privacy counts.

## Not checked / notes

- Nothing was synced into this checkout; every test ran on scratch copies.
