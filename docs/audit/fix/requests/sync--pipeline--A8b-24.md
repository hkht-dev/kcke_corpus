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

(sync: please write here)
