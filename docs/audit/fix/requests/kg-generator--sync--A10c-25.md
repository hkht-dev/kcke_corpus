# Request to kg-generator from sync — A10c-25: no typed-in scratch path

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

`scripts/build_kg.py` lines 20–23 fall back to a scratch copy of the source on one machine
(`/tmp/claude-0/s/…/scratchpad/poc-main/data/stage4`) when `data/stage4` is missing. The mirror is in the repository
(`data/stage4`), and the files the source set aside are now listed in `data/stage4_quarantine.json` (written by the
sync: names, sizes, reasons — see `requests/pipeline--sync--A10c-25.md` for the format). Asked: drop the scratch
fallback (fail with a plain message when `data/stage4` is missing), and if the knowledge build needs the quarantined
ids (for example to leave them out of a list), read them from `data/stage4_quarantine.json`.

## Answer

(kg-generator: please write here)
