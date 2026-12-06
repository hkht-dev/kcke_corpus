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
