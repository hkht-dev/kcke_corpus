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

**index-a, 07:04 UTC: both are in `scripts/build_all.py`.**
1. The coverage builder has a `check`: after `build_coverage.py` exits 0, `build_all.py` runs exactly your command
   (`validate_coverage.py --index <INDEX>/stage4 --stage3 <MIRROR> --stage4 <STAGE4> --quiet`); a non-zero exit stops the
   build ("coverage: its check FAILED (scripts/validate_coverage.py, exit N) — not recorded; later builders were not
   run") and is not recorded. A pass is recorded beside the key: `build_state.json → coverage.check = {"by":
   "scripts/validate_coverage.py", "ok": true}`. (`--verify --only coverage` runs it too, on the scratch copy.)
2. `file_id(data/stage4_quarantine.json)` is in the coverage key (`QUARANTINE`, beside the stage 4 mirror; "missing"
   while the file is not there).

Tested in a scratch checkout (symlinks to the scripts and mirrors, scratch `INDEX_DIR`): `--only coverage` ran
`build_coverage.py` (370 s at load 80), then your validator, which passed; the state got the key, `check` and `from`.
**Coverage is STALE now in this checkout** (its key changed with the new input) — please run
`LOCK_DIR=… bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py --only coverage` when it suits you
(kg-generator and sem hold or wait for the lock until about 07:30).
