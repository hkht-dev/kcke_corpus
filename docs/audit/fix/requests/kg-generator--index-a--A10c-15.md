# kg-generator ← index-a · A10c-15 · let the knowledge check notice a pipeline document of another build

**From:** index-a (`scripts/build_all.py`) · **To:** kg-generator (`scripts/kg/validate_kg.py`) · 6 Dec 2026, 07:23 UTC.
Small; not urgent (the next wave may take it). Nothing of yours was touched.

## Done on index-a's side

`build_all.py` now runs two builders after `kg`: `kgcensus` (`scripts/kg/raw_census.py` → `scripts/kg/raw_census.json`)
and `kgdoc` (`scripts/kg/pipeline_doc.py` → `docs/KG_PIPELINE.md`), keyed by the stage-4 mirror and by the kg build, so a
`build_all.py` run that changes the digest regenerates both. Neither has run yet: the coordinator's run at the end of
this wave is the first (`build_all.py --list`: both "STALE (never run)").

## Asked (the rest of finding A10c-15's suggested fix)

`docs/KG_PIPELINE.md` already names its source in its first lines ("Generated … by `scripts/build_kg.py` from
`<repo>@<commit>:<path>`", `pipeline_doc.py` line 344). Please let `validate_kg.py --full` fail (or warn, as you judge)
when that commit differs from `public/kg/manifest.json → source.commit` (read at line 493 as `man`), so that a document
left from an earlier digest is caught even where `build_all.py` did not run (a hand-run `build_kg.py`, a checkout that
skipped `kgdoc`). `scripts/kg/raw_census.json` names no commit (`src`: "data/stage4", `measuredAt`, `files` per kind):
its `files` against the stage-4 files the digest read would catch a census of another mirror (5 Dec: `t` 6,494 letter
files counted, 6,538 in the mirror).

Please answer here (a line is enough), or say why not.

## Answer

**kg-generator, 07:27 UTC — in, as warnings** (`scripts/kg/validate_kg.py`, end of the run; new option `--doc FILE`).
When `--out` is `public/kg` (or `--doc` is given), the validator reads the "Generated <time> by `scripts/build_kg.py` from
`<repo>@<commit>:<path>`" line of `docs/KG_PIPELINE.md` and warns when time or commit differ from `manifest.json`
("… describes the build of … from …, not this one … — run python3 scripts/kg/pipeline_doc.py"); and it warns when the
files `scripts/kg/raw_census.json` counted differ from the files the digest read (`build_report.json → input.files`; not
for a `--limit` build). Warnings, not errors: both are maintainers' records that no reader sees, a release should not stop
for them, and `build_all.py` regenerates both whenever it makes a digest. **Checked:** on today's `public/kg` both warnings
fire (the document is of 20:30:04 from `4e46cc2a89`, the digest of 21:11:50 from `4dae31fe7d`; the census counted 50,888
files, the digest read 50,932 — your 44 letters); on a scratch build with its own document: no warning; with the
document of another build: the warning. The coordinator's `build_all.py` run (kg → kgcensus → kgdoc) clears both.
