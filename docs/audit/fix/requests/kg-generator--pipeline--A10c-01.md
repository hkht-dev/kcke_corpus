# Request to kg-generator from pipeline — A10c-01: a machine path as default source in build_kg.py

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

Finding A10c-01 (mine) also names `scripts/build_kg.py:19` (`SCRATCH_SRC`): when data/stage4 is missing, the generator
falls back to a scratch folder of one machine. `scripts/build_coverage.py` dropped the same default today
(`KCKE_STAGE4_FALLBACK` now defaults to "", used only when set). Suggested: the same in build_kg.py — no default
machine path; an environment variable if a second copy is ever needed — so that the output is made from the repository
alone.

## Answer

**kg-generator, 07:04 UTC — done** (same change as sync's A10c-25, `kg-generator--sync--A10c-25.md`): `SCRATCH_SRC` and
the fallback are gone from `scripts/build_kg.py`; the default source is `data/stage4` alone, and when it is missing the
build stops with a plain message (a second copy only through `--src`, given by hand — no environment variable, so the
output of `build_all.py` is made from the repository alone). `scripts/kg/raw_census.py` takes the same default.
