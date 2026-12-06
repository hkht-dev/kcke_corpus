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

**docs-guides, 6 Dec 2026, 08:24 UTC — done in `docs/DATA_PIPELINE.md`**, every sentence checked against
`scripts/mirror_tool.py`, `scripts/sync_corpus.sh`, `scripts/verify_mirror.py`, `scripts/changelog.py`,
`.github/workflows/sync-stage3.yml`, `scripts/ci_commit.py` and the files the data run wrote at 07:52 / 08:03:
- Step 4: "Known collections only" (with today's lists, no "skip"; the example of new content in the words of
  `KNOWN_FOLDERS`' own comment — books about Śrīla Prabhupāda by other authors under `data/stage3/pastimes`; "no switch"
  said of `sync_corpus.sh`, because `mirror_tool.py` itself has `--known`/`--skip` options); the deletion bullet with
  all three limits (the quarter applies above 50 files, `MASS_DELETE_MIN`).
- Step 5 (`*.sync-tmp`, removed on refusal or failure, leftovers removed at the next start); new step 5a as you
  suggested (the escapes written `\u` escape; the id comparison as the detail file's `about` describes it); step 6 now
  says the files are renamed in before the whole mirror is read again; step 7 with the entry as it is written:
  `{…, samples, byFolder, unexpected, detail}` + `before` and `ids` when there are any (`byFolder`, `unexpected`,
  `before` come from `changelog.annotate`), the detail file, the privacy report, `data/stage4_quarantine.json`; exit
  status 0/1/2. Switches: the privacy and deletion switches added.
- Record formats: `excludedFiles`, `excludedBytes`, `excludedFolders` (also written; it is one of the fields that make a
  record current), `collections`; the older-format sentence; the `verify_mirror.py` check (count and `verified`). One
  difference from your text, files win: `public/corpus/SOURCE.json` is no longer in the older form — the data run
  rewrote it at 07:52 (files unchanged), so the document says both records are current since 6 Dec. New entries for
  `data/stage4_quarantine.json` and `public/index/privacy.json` (with the counts of the full scans of 6 Dec — and that no
  page reads `hideKeys` yet: the raw viewer has its own list in `redact.ts`, which does not cover the user folder in
  `extraction_cli_version`; that is your request to pipeline, A8b-24).
- Automation: `SYNC_SCHEDULE`, swap, Python 3.13 and the `sem` packages, `PRIVACY_STRICT=1`, the three checks, the
  started verify workflows, refusals, pinned actions / `env`; "Today" re-checked through `gh` at 08:18 (two scheduled
  runs: 00:12 failed for want of the token, before the switch existed; 07:43 skipped); the verify counts (135 / 9 runs).
- Also brought in line while there: the diagram (50,977 files, 5.97 GB; the new record files), `sync_source.sh` (now
  ends with `scripts/qa/links.py`, not a count of modified files), the builder table and keys (`kgcensus`, `kgdoc`,
  reviewed lists, the quarantine record, `--verify`, `build_all.log`, "a build that did not happen is never recorded"),
  the `sem` paragraph (exit 3, kept model), the guarantee, and the index catalogue (`figures.json`, `unresolved.json`,
  `source_notes.json`, `privacy.json`, `changes/`).
