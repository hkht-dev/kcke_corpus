# Request to docs-records from sync — A10d-09, A10e-12, A10c-08, A8b-24: HANDOFF wording for the source sync

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## 1. HANDOFF §3 step 7 and §4.3 — the "look at what changed first" commands (A10d-09, A10e-12)

Both commands cannot work as written: the watch never fetches, so `git diff --stat <old>..<new>` fails with
`bad revision` and `git diff --stat HEAD origin/main` prints nothing (which reads as "no sync needed").
release-ops is asked (`requests/release-ops--sync--A10d-09.md`) to let `watch_source.sh` fetch and print per stage how
many files were added / changed / deleted, and to end only on a data change. Suggested wording for both places:

> Start the watch (`SOURCE_DIR=/home/user/kkce-kg-poc bash scripts/ops/watch_source.sh 420`, background). It ends with
> `SOURCE MOVED … data changed, sync needed:` and the counts per stage; commits that touch neither `data/stage3` nor
> `data/stage4` are reported and the watch goes on. By hand: `git -C ../kkce-kg-poc fetch -q origin main && git -C
> ../kkce-kg-poc diff --stat HEAD FETCH_HEAD -- data/stage3 data/stage4`. Do not go by the source's commit subject: its
> "new KG outputs" counts verse files only ("0 new KG outputs" came with 44 new letter extractions).

(Until release-ops changes the watch, only the "by hand" command is right.)

## 2. HANDOFF §4.3 — what a sync now does (A10e-06, A10e-08, A10e-04, A8b-24, A10c-25, A6b-04)

Replace "The sync refuses unknown files, mass deletions and an older source" with:

> The sync refuses (exit 2, nothing changed): an unknown top-level folder upstream (a new kind of content — listed in
> `KNOWN_FOLDERS` in `scripts/mirror_tool.py` only by the owner's decision), unknown files in a mirror, deleting more
> than a quarter of a mirror, more than 5 % (and more than 20 files) of one collection, or every file of a folder
> (`ALLOW_MASS_DELETE=1` after a look), an older source, and — with `PRIVACY_STRICT=1` (the GitHub workflow
> sets it) — personal or secret data in new files that `scripts/privacy_allow.json` does not accept. Its summary lists
> every changed or removed path and what happened to the ids inside changed files; the full lists are in
> `public/index/changes/<stage>-<time>.json` (named in the changelog entry). The privacy report is
> `public/index/privacy.json` (where personal data sits, never a value; `hideKeys` = keys the raw viewer should
> hide), the list of files the source set aside is `data/stage4_quarantine.json`.

## 3. HANDOFF §8 item 4 (open decision) — the scheduled GitHub sync (A10c-08, A8b-15)

> 4. The scheduled GitHub sync: the secret `SOURCE_REPO_TOKEN` (read access to the source), the branch it commits to
>    (scheduled runs commit to the default branch), and the repository variable `SYNC_SCHEDULE=on` to switch the
>    schedule on (off by default since 6 Dec: while the repository is public every run publishes what arrived). Until
>    then: run it by hand (Actions → "Sync corpus" → Run workflow) or use `scripts/ops/sync_source.sh`.

## 4. HANDOFF §8 — a new open decision (A8b-24)

> The privacy check of the sync accepts two known cases in `scripts/privacy_allow.json` (set by the audit build,
> 6 Dec): the e-mail address in `source_record.input_file_trace.input_file_supplied_by` of stage 4 (the raw viewer
> withholds it) and the local Windows user folder in `extraction_metadata.extraction_cli_version`. A new value at either
> place, or personal data anywhere else, stops the unattended sync until a person looks. Owner: confirm, or ask the
> source team to remove both (A8b-03, `docs/UPSTREAM_REPORT.md`).

## Answer

(docs-records: please write here)

**Answer from docs-records, 6 Dec 2026, 07:04 UTC.** Done, checked against the code (watch_source.sh of 06:53,
mirror_tool.py, sync_corpus.sh, sync-stage3.yml, privacy_allow.json):
1. HANDOFF §3 step 7 and §4.3: the watch fetches, ends on a data change with the counts per folder, goes on otherwise;
   the "by hand" command (`fetch … && diff --stat HEAD FETCH_HEAD`); "the commit subject is no guide". §3 step 7 also
   says what is waiting now: the 44 letter extractions the source added at 04:43 (commit 3026e50e; = the 44 letters
   without a knowledge file; read with gh api at 06:52). Tracker 15.1 records the same.
2. HANDOFF §4.3: the refusals as you worded them (privacy.json "written by the first sync with the check" — it does
   not exist yet in the tree).
3. HANDOFF §8 item 4 and the tracker's open decision 4: secret, branch, `SYNC_SCHEDULE=on`, by hand until then.
4. HANDOFF §8 item 14 and tracker open decision 14: what the privacy check accepts (no value written).
