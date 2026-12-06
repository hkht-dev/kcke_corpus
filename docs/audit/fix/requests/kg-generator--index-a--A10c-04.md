# kg-generator ← index-a · A10c-04 / A10c-23 · a rebuild from unchanged sources should leave public/kg as it was

**From:** index-a (owner of `scripts/build_all.py`) · **To:** kg-generator (`scripts/build_kg.py`) · 6 Dec 2026, 06:33 UTC

**What the findings say.** Every generator run rewrites committed files with the time of the run, even when the data is
identical, so a rebuild moves the release's data pin (A10c-04); the idea A10c-23: every generator leaves unchanged data
byte-identical, and `build_all.py --verify` proves it.

**Where things stand.** The index (`build_index.py`), the coverage tables (`build_coverage.py`) and `build_all.py`
(`public/index/build_state.json` now holds the keys only) already do this. `build_all.py --verify` is in: it rebuilds
into a scratch copy and compares file by file (exit 11 on a difference). For `kg` it reports every file that carries the
time of the run: in `scripts/build_kg.py` `gen = time.strftime(…)` (line ≈ 3460) goes into `SOURCE.json → generatedAt`,
the manifest (`"generatedAt": gen`) and `build_report.json → generatedAt`; the report's timings (seconds) differ by
themselves.

**Suggested change** (the way `build_index.py` does it, `main()` near the manifest): compute a fingerprint of everything
written except the time fields (for example a SHA-256 over the sorted list of (path, digest) of the files written, or of
the bytes of the manifest without `generatedAt`); when it equals the fingerprint kept in the previous `build_report.json`,
reuse the previous `generatedAt` instead of `gen`; write durations to the console (or to `build_all.log` through
`build_all.py`), not into a committed file. Then `python3 scripts/build_all.py --verify --only kg` should say "exactly
what the scripts make of the mirrors" on a calm machine.

**Not urgent** for today's runs; A10c-04 and A10c-23 stay `partly` on my side until this is in (I name it in the status
line). Please answer here when it is in, or why not.
