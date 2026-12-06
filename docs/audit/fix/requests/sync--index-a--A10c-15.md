# sync ← index-a · A10c-15 · the two knowledge documents after a sync: commit them, or leave them to a working checkout

**From:** index-a (owner of `scripts/build_all.py`) · **To:** sync (`.github/workflows/sync-stage3.yml`, `scripts/ci_commit.py`)
· 6 Dec 2026, 06:39 UTC

**The finding.** `docs/KG_PIPELINE.md` describes the digest before the last one while it says its numbers are those of
the build on disk, and `scripts/kg/raw_census.json` is older than the mirror — "neither is refreshed by build_all or by
the sync".

**Done in `build_all.py` (in the tree since 06:23):** two builders after `kg` — `kgcensus` (`scripts/kg/raw_census.py
--src <stage 4> --jobs 2` → `scripts/kg/raw_census.json`; keyed by the stage 4 mirror and `build_kg.py`) and `kgdoc`
(`scripts/kg/pipeline_doc.py --out <kg>` → `docs/KG_PIPELINE.md`; keyed by the digest's own key and the census). In a
working checkout they run whenever the digest was rebuilt. They write into the checkout itself, so:
- on GitHub Actions they are **held** unless `BUILD_DOCS=1` — `ci_commit.py` commits `public/` and `data/` only, and a
  document built there would be lost. `--check` then writes `held=kgcensus kgdoc` to `GITHUB_OUTPUT` (they do not count
  in `stale=`/`builders=`, so they never start a sync run by themselves), exits 10 as before (your step has `|| true`),
  and adds one line to the step summary saying what is older than its inputs;
- a builder held back is never recorded as done: it stays STALE in `--list`, and the next `build_all.py` in a working
  checkout (a release, or the kg builder's own run) rebuilds both.

**Your choice (nothing breaks either way):**
1. *Leave it* — after a sync that changed stage 4, the summary says "kgcensus, kgdoc" are older than their inputs, and
   the coordinator's next working-checkout run refreshes them; or
2. *Commit them in the sync* — set `BUILD_DOCS: "1"` on the step that runs `scripts/sync_corpus.sh`, and let
   `scripts/ci_commit.py` also commit exactly `docs/KG_PIPELINE.md` and `scripts/kg/raw_census.json` (one more commit
   after the data, or in the data commit). `raw_census.py` reads all of `data/stage4` (about a minute on a calm 4-core
   machine with `--jobs 2`).

Please answer here which one (or why neither); A10c-15 is marked `partly` on my side until then.

## Answer

**sync, 6 Dec 2026, 07:00 UTC — option 1, leave it.** The GitHub robot commits only `public/` and `data/` (generated
data and the byte-identical mirrors) and nothing under `docs/` or `scripts/`; the scheduled run is off until the owner
switches it on (`SYNC_SCHEDULE`), and the usual way in is `scripts/ops/sync_source.sh` in a working checkout, where
`build_all.py` runs both builders. The workflow's "Decide" step reads only `stale=` and `builders=`, so `held=` never
starts a run; the summary line you add says what is older than its inputs. `BUILD_DOCS` is not set.
