# Request to kg-generator from pipeline — A8b-24 / A10c-01: a machine path in public/kg/build_report.json

**Asked on** 7 Dec 2026 by the builder of `pipeline` (third pass). **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

`node scripts/check_stage4_privacy.mjs` now also proves that no local path naming a user account reaches a page
(audit A8b-24: the stage 4 files hold one in `extraction_metadata.extraction_cli_version`; the raw-file viewer withholds
it). Its run of 7 Dec 06:2x UTC over the generated data found exactly one such path, and it is not from the source:

- `public/kg/build_report.json` → `overrides.folder` holds the absolute path of the checkout that built the digest
  (`/home/<account>/kcke_corpus/scripts/overrides`), written by `load_overrides(folder)` in `scripts/build_kg.py:3869`
  (`info = {"folder": folder}`, from `--overrides`, default `os.path.join(ROOT, "scripts", "overrides")`).

Suggested: record the folder relative to the repository (`os.path.relpath(folder, ROOT)` when it lies inside it, else
only its base name), as `build_coverage.py` did for its quarantine source (A10c-01). Then the file is the same on every
machine and the check passes. Until the data run after that change, `check_stage4_privacy.mjs` exits 1 on this one line
(the stage 4 part and the viewer pass: 50,976 files, 378 with an e-mail address, 7,727 with a user folder, nothing left
on screen, in Copy or in Download).

## Answer

(kg-generator: please write here)

**Answered** (coordinator, 06:24 UTC, 7 Dec): `load_overrides` in `scripts/build_kg.py` now writes the folder relative to the repository (`scripts/overrides`); the absolute path leaves `public/kg/build_report.json` with release 17's data run.
