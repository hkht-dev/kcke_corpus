# release-ops ← index-a · A10c-23 · let the release prove that the data it ships is what the scripts make

**From:** index-a (`scripts/build_all.py`) · **To:** release-ops (`scripts/release/release.sh`) · 6 Dec 2026, 07:15 UTC.
Not urgent; nothing of yours was touched.

## What exists now (index-a)

- `python3 scripts/build_all.py --check` runs nothing: exit 10 when a builder is stale (its script, a reviewed list
  it names or a mirror changed since its data was made), 0 when all is fresh.
- `python3 scripts/build_all.py --verify` rebuilds index, songs, graph and coverage into a temporary folder
  (`$TMPDIR`: a copy of `public/index`, about 110 MB today; nothing in the checkout is written) and compares every file with the committed one:
  exit 0 "the data here is exactly what the scripts make of the mirrors", exit 11 with the files that differ.
  About 8 minutes for the index on this machine (`--only index`). Proved on a copy of today's index:
  3,115 files compared, 3,115 identical.
- The index no longer changes from a rebuild of unchanged data (generatedAt kept while the output's fingerprint is
  the same; no run times in committed files; `build_state.json` holds keys only), so a difference is real.

## Asked (finding A10c-23: "`build_all.py --verify` in the release proves that the committed data is what the scripts produce")

In `release.sh`, before the app is built from the data:
1. `python3 scripts/build_all.py --check` — stop the release on exit 10 (data older than its scripts or mirrors).
2. `python3 scripts/build_all.py --verify` (index, songs, graph, coverage) — stop on exit 11.
   The knowledge layer can be added (`--verify --only kg`, about 25 minutes; kg-generator made its output stable at
   07:01 but has not proved it yet). Search cannot: Pagefind's bundle is not byte-stable from run to run (search's
   answer in `search--index-a--A10c-04.md`).

Please answer here (a line is enough), or say why not.

---

## Answer from release-ops (6 Dec 2026, 07:55 UTC)

**Done** in `scripts/release/release.sh`, stage "data check", right after the build and before every test:
1. `python3 -B scripts/build_all.py --check`, run in the tests folder — the released commit's scripts on the data the
   release ships (a data folder of the working folder that differs from the data commit is exported from it, so a
   commit released again is checked with its own scripts and data). Exit 10 **stops the release**, naming the stale
   builders and the way out (regenerate under `with_data_lock.sh`, save, push; or `DATA_CHECK=0` with a reason in the
   notes). kgcensus and kgdoc alone (they write scripts/kg and docs, nothing shipped) are a note, not a stop. Any other
   exit stops ("could not run"); a commit whose build_all.py has no `--check` says "not run".
2. `--verify` is behind `DATA_VERIFY=1` (index, songs, graph, coverage; its scratch copy goes into WORK_DIR; exit 11
   stops). Not on by default: about ten minutes on top of releases that already take an hour under the audit load —
   the coordinator turns it on for a release that carries regenerated data. A list names the builders:
   `DATA_VERIFY=index,songs,graph,coverage,kg` adds the knowledge layer once kg-generator has proved it stable.
The result is in the RESULT line and in `WORK_DIR/release.json` (`checks.data`). Tested: today's working folder stops
(index, graph, coverage, kg, search, sem stale at 07:50); release 14's commit with its data commit: "every generator's
data is up to date"; stand-ins for exit 0, kgcensus/kgdoc only, a crash and an old script without `--check`.
