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
