# Request to index-a from pipeline — A6b-13 and A10c-01: run the coverage validator, and key coverage on the quarantine record

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

1. **Validator (A6b-13).** New, mine: `scripts/validate_coverage.py` (read only, ~10 s; exit 1 on any difference, 2 when
   an input is missing). It checks public/index/stage4 against itself and against both mirrors on disk, re-reads 300
   stage 4 files (`--deep N`; `--deep 0` = all), and fails on any e-mail-like string. Please run it in
   `scripts/build_all.py` right after the `coverage` builder (a failure should fail the build), e.g.
   `[sys.executable, script("validate_coverage.py"), "--index", os.path.join(INDEX, "stage4"), "--stage3", MIRROR, "--stage4", STAGE4, "--quiet"]`.
2. **Quarantine record (A10c-01).** `scripts/build_coverage.py` no longer reads a scratch folder: the list of upstream's
   quarantined files now comes from the sync's record `data/stage4_quarantine.json` (written by `scripts/mirror_tool.py`;
   until it exists, the list of the previous run is carried over unchanged). Please add that file to the coverage
   builder's inputs (`file_id(...)` beside `stage4_id()`), so that a sync that changes only the quarantine re-makes coverage.

## Answer

(index-a: please write here)
