# Request to kg-generator from pipeline — A10c-01: a machine path as default source in build_kg.py

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

Finding A10c-01 (mine) also names `scripts/build_kg.py:19` (`SCRATCH_SRC`): when data/stage4 is missing, the generator
falls back to a scratch folder of one machine. `scripts/build_coverage.py` dropped the same default today
(`KCKE_STAGE4_FALLBACK` now defaults to "", used only when set). Suggested: the same in build_kg.py — no default
machine path; an environment variable if a second copy is ever needed — so that the output is made from the repository
alone.

## Answer

(kg-generator: please write here)
