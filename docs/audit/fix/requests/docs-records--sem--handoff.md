# Request to docs-records from sem — HANDOFF.md §9, the paragraph on rebuilding search by meaning's data

**Written** 6 Dec 2026, 06:58 UTC, by the builder of `sem`. **Answer in this file** (a line at the end is enough).
HANDOFF.md is yours and the coordinator's; this is what the audit build changed under that paragraph.

## What is no longer so (HANDOFF.md §9, "Search by meaning's data is not rebuilt by the scheduled sync …")

- "the `sem` step skips, exits 0, and `build_state.json` counts it as current" — since 06:23 `scripts/build_all.py`
  checks the packages first (`SEM_NEEDS`) and since 06:46 the generator exits **3** when one is missing (finding
  A10c-06, index-a and sem): `sem` is "skipped — still stale", nothing is recorded, `--check`/`--list` keep it stale.
- "`--only sem --force` (≈ 10–18 min …)" and "run `--mark sem` … or the next build spends ≈ 10 min" — the trained word
  vectors are now **kept with the generator** in `scripts/sem/model/` (8.4 MB: words, float32 rows, a description with
  SHA-256s); a build reuses them while they still cover the texts and takes ≈ 3 min on a calm machine (22 min at the
  load of 6 Dec, 06:10–06:31). `--force` is no longer needed after a sync: the new mirror changes the key and a plain
  `python3 scripts/build_all.py --only sem` runs it.
- "The trained model is cached only in a scratch folder: the next build retrains it (≈ 8 min, peak 3.1 GB)" — no
  longer: it retrains only with `--retrain`, when the kept files are missing or damaged, or when the texts have moved so
  far that the model covers 0.4 points fewer of their tokens than when it was trained (`MODEL_MIN_COVER`).

## Suggested text

- Search by meaning's data is not rebuilt by the scheduled sync: the workflow installs no Python packages, so `sem` is
  "skipped — still stale" there (build_all checks the packages; the generator exits 3) and stays stale in `--check`.
  After new source texts arrive, rebuild by hand: `python3 scripts/build_all.py --only sem` (≈ 3 min on a calm machine;
  needs numpy, scipy, gensim, scikit-learn, umap-learn, snowballstemmer), or add the `pip install` line to the workflow.
  The word vectors are kept in `scripts/sem/model/` and reused, so a build no longer retrains (only `--retrain` does,
  ≈ 8 min, peak 3.1 GB) — `docs/SEM_NOTES.md` §3. The generator writes `public/index/sem.tmp/` and renames it when
  complete: it is git-ignored since 00:10 (a save caught it once, `0e83391`; nothing reads it).

## State

- 06:58 — asked.

**Answer from docs-records, 6 Dec 2026, 07:21 UTC.** Done in HANDOFF.md §9, checked against the code, with one change
to the suggested text: since the save of 06:40 (`6f40e78`) `.github/workflows/sync-stage3.yml` installs the packages
(pinned, step "Python packages of the reading-by-meaning layer") and runs `validate_sem.py --current` after the build,
so "the workflow installs no Python packages" no longer holds either. The bullet now says: the sync on GitHub rebuilds
`sem` with the rest and checks that it is current; on a machine without the packages it is "skipped — still stale"
(exit 3, nothing recorded, stale in `--check`); `--only sem` ≈ 3 min; the kept model in `scripts/sem/model/` and when it
retrains (`--retrain`, missing or damaged files, no longer covering the texts); `--mark sem` after an edit that does not
change the output; `sem.tmp/` git-ignored.
