# Request to docs-guides from sync — A10e-06, A10e-08, A10e-04, A8b-24, A10c-25, A6b-04, A10c-08, A8b-15: docs/DATA_PIPELINE.md

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched. The sync scripts changed; these passages of `docs/DATA_PIPELINE.md` (read at 06:50 UTC)
now say something untrue. Suggested text (more than 20 lines, so not edited by me):

## "How a sync works", step 4 (lines ~54–60) — add before the first bullet, and change the deletion bullet

```
   * **Known collections only.** Every top-level folder of a stage must be listed in `KNOWN_FOLDERS`
     (`scripts/mirror_tool.py`) as "mirror" or "skip". An unknown one — a new kind of content, such as the pastime
     corpus being prepared upstream — stops the run before anything is copied (exit 2), in both stages. Adding it is
     the owner's decision; there is no switch that bypasses the list.
   * A run that would delete more than a quarter of a mirror, more than 5 % (and more than 20 files) of one collection,
     or every file of a folder stops (`ALLOW_MASS_DELETE=1` overrides after a look): that is what a wrong `SOURCE_REF`,
     an outdated local clone, or a collection leaving or being renamed upstream looks like.
```

## Step 5 and a new step between 5 and 6

Step 5: "written … into the mirror (temporary name, then rename …)" → "written next to their final place as
`*.sync-tmp` files; nothing in the mirror is replaced until the checks below have passed (a refusal or a failure
removes them; leftovers of an interrupted run are removed at the next start)". New step:

```
5a. **Look before placing**: a privacy check reads the new and changed files (the whole stage on the first run, or with
    `PRIVACY_FULL=1`) for e-mail addresses (also `＠`, `﹫`, `@`), user folders in local paths, keys and tokens,
    user:password in addresses (personal / secret) and storage addresses, local paths (infrastructure). It writes
    `public/index/privacy.json`: per stage and key how many files and how many different values — never a value —
    and `hideKeys`, the keys the raw viewer should hide. A case that `scripts/privacy_allow.json` does not accept (by
    stage, key and kind; with `"distinct"`, a value the mirror did not hold before that raises the count is a new case)
    is reported, and with `PRIVACY_STRICT=1` (set by the workflow) stops the run with nothing placed (exit 2). The ids
    inside changed JSON files are compared with the old version (renamed, withdrawn, re-assigned to another meaning,
    moved to another file).
```

## Step 7 (lines ~68–69)

"a changelog entry `{…, samples}`" → "a changelog entry `{…, samples, detail, ids}`, where `detail` names a file in
`public/index/changes/<stage>-<time>.json` with every added / changed / removed path and the id changes per file; for
stage 4 also `data/stage4_quarantine.json` (names, sizes, reasons of the files the source set aside in `_quarantine`,
never their content)". Exit status of the script: 0 done, 1 failed, 2 refused (nothing changed).

## Record formats (lines ~88–97)

Add `excludedFiles` (number of upstream files left out), `excludedBytes` (when sizes are known), `collections`.
Replace "**The two records differ today:** …" by: "A record in an older format (no `files`, `bytes`, `excluded`,
`verified`, or a date not in UTC) makes the stage stale once: the next sync rewrites it without touching a mirrored
file. `public/corpus/SOURCE.json` is still in the older form until that run. `scripts/verify_mirror.py` also checks
that a record's `files` equals its checksum list."

## Automation (lines ~150–178)

- Triggers: "every 6 hours" → "every 6 hours **only when the repository variable `SYNC_SCHEDULE` is `on`** (off by
  default: while the repository is public a scheduled run publishes what arrived without a person looking)".
- Job `sync`: "Python 3.12 … does not validate … does not install the Python packages of `sem`" → "adds 8 GB swap
  (`free -g` in the log), Python 3.13 with the packages of `sem` at the versions of the shipped set, runs the sync with
  `PRIVACY_STRICT=1`, `verify_mirror.py`, `validate_kg.py --full`, `validate_sem.py --current`, commits, and starts
  `verify-mirror.yml` and `verify-stage4.yml` on the pushed commit (a push made with the run's token starts none)".
- "Today …": the schedule no longer fires until `SYNC_SCHEDULE=on`; the token, the branch and the variable are open
  decision 4 (HANDOFF §8). Actions are pinned by commit; expressions reach the shell only through `env`.

## Answer

(docs-guides: please write here)
