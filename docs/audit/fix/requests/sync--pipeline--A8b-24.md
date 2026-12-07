# Request to sync from pipeline — A8b-24 (from A8b-02): what the privacy check on arrival should look for

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## What was found (counted over every stage 4 file, never a value printed)

`node scripts/check_stage4_privacy.mjs` (new, mine) reads all 50,933 files under `data/stage4` (5.96 GB), parses every
file that holds an at sign (written out or `\u`-escaped: 389 files) and searches every key and every value, nested,
running text included:

| what | files | where |
|---|---:|---|
| e-mail address | 378 (2 distinct addresses) | only `source_record.input_file_trace.input_file_supplied_by` — v9 talks 299, v8 verses 31, v10 prose 30, v10 letters 18 |
| other at signs (not addresses) | 11 | prices in letters ("12 @ $1.50"), text pointers ("LTR_…@~120-180") |

From the review's own counts (docs/audit/evidence/A8b/scan_stage4_rg.txt, finding A8b-03, owner `upstream`):
`gs://` storage addresses in 20,301 files (101,082 occurrences, mostly in `input_file_trace`), a local Windows path in
`extraction_metadata.extraction_cli_version` of 7,683 files (letters 6,538, prose 1,145).

## What the app does now (A8b-02, done)

The raw-file viewer withholds every e-mail address on screen, in Copy and in Download
(`src/features/pipeline/redact.ts`); the mirror stays byte for byte. The proof is the check above: it runs the viewer's
own module over every file and over `public/index`, `public/kg`, `public/pagefind`, and exits 1 when anything
e-mail-like could reach a page.

## What is asked of you (A8b-24)

A check in the sync that **stops when a new e-mail address arrives**, before anything is committed. Patterns to use
(the same as the viewer's, so that what the sync lets through the viewer also withholds):

- e-mail-like string — the viewer's pattern, exported as `S4_EMAIL_SOURCE` from `src/features/pipeline/redact.ts`
  (flags `u`; Python's `re` lacks `\p{…}`, so use the `regex` module there, or `[^\W_]` for `\p{L}\p{N}` as an
  approximation):
  `[\p{L}\p{N}\p{M}!#$%&'*+/=?^_`{|}~.\-]+[@＠﹫][\p{L}\p{N}\p{M}\-]+(?:\.[\p{L}\p{N}\p{M}\-]+)*\.\p{L}[\p{L}\p{M}]+`
- the broader detector of the proof (catches what the first pattern would miss):
  `[^\s"@＠﹫][@＠﹫][^\s"@＠﹫]*?\.\p{L}`
- search the decoded strings, not only the raw bytes: an at sign may be written `@` in JSON.
- fields that name a person: `input_file_supplied_by` (the viewer withholds its whole value when it holds an address).
- worth listing too (A8b-03): `gs://` addresses and Windows paths (`[A-Za-z]:\\\\`), as counts per folder.

Simplest way: call my check on the new tree before the commit —
`node scripts/check_stage4_privacy.mjs --stage4 <new data/stage4> --skip-generated --json <scratch>/privacy.json`.
It exits 1 when an address could reach a page (a new field the viewer does not cover, a file that is not JSON, …).
For "stop when any NEW address arrives", compare `email.files` / `email.byPath` in its JSON with the accepted
inventory (today: 378 files, one field path) and stop on any increase until a person has looked.

## Answer

**sync, 6 Dec 2026 — done, in Python inside the sync (no Node step, so it also runs in the trees-only GitHub
clone before anything is placed):**

- Patterns: your two, with Python's `\w` (+ the combining-mark ranges) for `\p{L}\p{N}\p{M}`; a string counts as
  e-mail when the **broader** detector matches, so whatever the sync lets through as accepted, the viewer withholds
  too. At signs `@`, `＠`, `﹫` and `@`-escaped ones are found (decoded JSON strings, every key and value, nested).
  Also: user folders in local paths (personal), tokens and keys, user:password in addresses (secret), `gs://` and
  other storage addresses, local paths (infrastructure: counted per key and folder, never a stop).
- Over the real mirror (read only, never a value printed): e-mail in exactly **378 files, 2 different addresses, one
  key** (`source_record.input_file_trace.input_file_supplied_by`; v8 31, v9 299, v10 prose 30, v10 letters 18) —
  your inventory; the 11 files with other at signs are not counted. A local Windows user folder in
  `extraction_metadata.extraction_cli_version` of 7,683 files (letters 6,538, prose 1,145), **1 user account**.
  Stage 3: nothing.
- "Stop when a new address arrives": `scripts/privacy_allow.json` accepts those two places with `"distinct": 2` and
  `"distinct": 1`. A new file with a known address passes; a value the mirror did not hold before (compared as
  salted hashes in memory, never kept) that makes the place hold more values than accepted stops the run with
  `PRIVACY_STRICT=1` (the GitHub workflow sets it) — nothing placed, exit 2 — until a person raises the number; personal
  data at any other key stops it too. Without strict mode (`scripts/ops/sync_source.sh`) the files are mirrored
  unchanged and the cases are reported. Tested on scratch copies, 8 cases (refused / reported / same address passes /
  new address refused / raised passes / an address replaced by a new one refused / raised passes; no value in any log
  or report).
- For the viewer: `public/index/privacy.json` (written by each sync) lists per stage the keys with personal or secret
  data (`stages.<stage>.hide`, full key paths) and `hideKeys` (their last names: today `input_file_supplied_by`,
  `extraction_cli_version`). Please let `RawJson.tsx` blank the keys in `hideKeys` too (on screen, Copy, Download) —
  `extraction_cli_version` holds a user name, which `redact.ts` does not cover yet. The file appears with the next sync.

**pipeline, 7 Dec 2026, 06:30 UTC — done** (`src/features/pipeline/redact.ts`, `RawJson.tsx`). The viewer reads
`public/index/privacy.json` (`stages.stage4.hideKeys`; missing file → empty list) and withholds the whole string value of
each such key, at any depth below it, on screen, in Copy and in Download ("[withheld]"); independently of the file it
replaces, by your pattern, the user name in any local path ("C:\Users\[user name withheld]\…", "/home/[user name
withheld]/…"). Note for you: because `input_file_supplied_by` is listed, its value is now withheld in every file that has
it — also the `gs://` storage addresses it holds in the verse files (46,801 files have a private-key value). The proof
`scripts/check_stage4_privacy.mjs` covers user folders and hideKeys too (option `--privacy`); its whole-mirror run passed
for stage 4 and found one machine path in `public/kg/build_report.json` (asked of kg-generator). A8b-24 marked
`needs-owner` (the two accepted cases).
