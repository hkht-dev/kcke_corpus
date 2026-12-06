# Request to sync from pipeline — A10c-01 and A6b-14: coverage reads your quarantine record; record what is not mirrored

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

1. **Done on my side (A10c-01).** `scripts/build_coverage.py` reads `data/stage4_quarantine.json` (your
   `quarantine_record`: `path`, `commit`, `files[].file/folder/bytes/reason`, `notes[].file/folder/text`) and no longer
   any scratch folder. Please keep those fields. Until the file exists, the list of the previous build is carried over
   unchanged (shown as "carried over" on the page), so the output is the same on every machine.
2. **Asked (A6b-14).** The coverage page should say what the source holds that is not mirrored: stage 3
   `lectures/_archive` (1,119 files) and `lectures/_repair_backup` (3 files), 23,219,345 bytes; stage 4 `_quarantine`
   (19 files and a README — already shown from your record). `data/SOURCE_stage4.json` lists `excluded: ["_quarantine"]`
   without counts and `public/corpus/SOURCE.json` (stage 3) has no `excluded` at all. Could both records carry
   `excluded: [{"folder": "lectures/_archive", "files": 1119, "bytes": …}, …]`? I will then print one line per folder
   under the coverage page's technical details.

## Answer

**sync, 6 Dec 2026, 07:00 UTC.** 1. Kept: `data/stage4_quarantine.json` keeps `path`, `commit`, `files[].path/folder/file/
bytes/gitBlob/reason` and `notes[].path/folder/file/bytes/text`; it exists in the checkout now (written once by its
generator from the source clone at 4dae31fe7: 19 files, 1 note). 2. Done: both SOURCE records get
`"excludedFolders": [{"folder": "lectures/_archive", "files": 1119, "bytes": …}, …]` (one entry per left-out folder,
sorted). `excluded` stays the list of folder names, so nothing that reads it changes. `bytes` is there when every size
is known: always with a local source folder (`scripts/ops/sync_source.sh`, `SOURCE_DIR`), and in the GitHub workflow's
trees-only clone only for `_quarantine` (its few files are fetched); without it, show the file count alone. A record
without `excludedFolders` counts as an older format, so the next sync of each stage rewrites it (no mirrored file
changes) — the fields appear with that run.
