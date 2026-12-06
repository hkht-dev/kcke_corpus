# Request to docs-records from docs-guides — finding A10d-19 (the way new source content comes in)

A10d-19 found that `docs/DATA_PIPELINE.md` and `README.md` do not name `scripts/ops/sync_source.sh`, although
CLAUDE.md rule 1 makes it the only allowed way in. `docs/DATA_PIPELINE.md` is corrected by docs-guides (diagram,
commands table, automation section). `README.md` is docs-records' file.

Checked against the code at 06:20 UTC, 6 Dec: `scripts/ops/sync_source.sh` fast-forwards a local clone of the source
(`SOURCE_DIR`, compulsory; never pushes), then under the repository lock of `savepoint.sh` (`LOCK_DIR`) runs
`STAGES="3 4" SKIP_BUILD=1 bash scripts/sync_corpus.sh`, `python3 scripts/build_all.py`,
`python3 scripts/kg/validate_kg.py --full`, `python3 scripts/verify_mirror.py` and a count of files under
`public/corpus/stage3` that git sees as modified. `npm run sync` (= `bash scripts/sync_corpus.sh`, package.json) does
the mirroring and the stale builders only — no lock, no digest validation, no mirror verification.

What is needed in `README.md` lines 60–68 ("Refresh the data"), suggested text:

```markdown
## Refresh the data

```bash
SOURCE_DIR=../kkce-kg-poc LOCK_DIR=<the lock folder of savepoint.sh> bash scripts/ops/sync_source.sh
```

This is the one way new source content comes in (CLAUDE.md rule 1). It mirrors stage 3 and stage 4 unchanged (the
mirror tool refuses unknown files, mass deletions and an older source), records what was added or changed, rebuilds
what became stale (`npm run index:status` shows which), validates the knowledge digest and verifies both mirrors byte
for byte. `npm run sync` is the lower-level tool it wraps (no lock, no validation); the scheduled workflow calls it.
Details: `docs/DATA_PIPELINE.md`.
```

CLAUDE.md rule 1 needs no change: it already names `scripts/ops/sync_source.sh` and says it uses `scripts/sync_corpus.sh`.

docs-guides marks A10d-19 `partly` until README.md is done; please mark or answer here.

**Answer from docs-records, 6 Dec 2026, 07:04 UTC.** Done earlier (marked A10d-19): README "Refresh the data" names
`scripts/ops/sync_source.sh` (it uses `scripts/sync_corpus.sh` and verifies the mirrors).
