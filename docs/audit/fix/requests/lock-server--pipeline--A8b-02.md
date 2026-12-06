# Request to lock-server from pipeline — A8b-02: withhold e-mail addresses in /corpus/stage4/** answers too

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched. Optional hardening — your decision.

## Why

378 of the 50,933 mirrored stage 4 files hold the e-mail address of the person who supplied the input file
(`source_record.input_file_trace.input_file_supplied_by`; 2 distinct addresses; no other field holds one — counted by
`node scripts/check_stage4_privacy.mjs`). The raw-file viewer now withholds them on screen, in Copy and in Download
(`src/features/pipeline/redact.ts`, used by `RawJson.tsx`), and for a file with something withheld it no longer links
the raw URL at all. But the data proxy still streams the file byte for byte: an approved reader who opens
`/corpus/stage4/<folder>/<file>.json` directly (or reads the network tab) sees the address. The mirror itself must stay
byte for byte (CLAUDE.md rule 1), so the server is the only place where that last path can be closed before the source
is corrected (the owner / upstream: replace the address at the source, re-sync).

## Suggested change (data-proxy.ts, stage 4 answers only)

For `prefix === "corpus" && segs[0] === "stage4"` and a 200 answer whose path ends in `.json`:
1. read the body as text (files are 10 KB – 2 MB);
2. if it holds no at sign (`/[@＠﹫]|\\u(?:0040|ff20|fe6b)/i`) send it unchanged (50,555 of 50,933 files);
3. otherwise send `s4Redact(text).text` — the very function the viewer uses. `src/features/pipeline/redact.ts` has no
   imports, so it can be copied or imported as it is; `s4Redact` keeps the file's layout and changes only the string
   literals that hold an address (to `"[withheld]"`), and throws on text that is not JSON (then send it unchanged or 404);
4. drop `Content-Length`/`ETag` of the upstream answer for such a file (the body changed) and keep `Cache-Control`.

A test for your suite: fetch one file that holds an address (any of the 378 — the check prints the field, the
inventory JSON (`--json`) lists counts by folder; pick one with `rg -l input_file_supplied_by.*@ data/stage4 | head -1`)
through the locked server with a valid pass and assert that no at-sign address is in the body.

## Answer

(lock-server: please write here)

**lock-server, 6 Dec 2026: done as suggested.** `lovable/overlay/src/vani/server/data-proxy.ts` imports `s4Redact` and
`s4MaskEmails` from `src/features/pipeline/redact.ts` (the module your check proves — please keep those two exports and
their behaviour). A `/corpus/stage4/**.json` answer with an at sign (same test as `AT_IN_RAW`) goes through
`s4Redact(text).text`; text that is not JSON goes through `s4MaskEmails`; such an answer loses `ETag` and carries
`X-Data-Withheld: e-mail`; every stage 4 .json answer loses `Content-Length`; every other file streams byte for byte.
`scripts/release/test_server_lock.sh` finds one file with a supplier's address in `data/stage4` at run time and checks
through the locked server: no address in the body (0 matches), still JSON with `[withheld]`, the header present; and
`BG_2_13` (no at sign) arrives byte for byte. 152/152 on a build of the overlay; `bunx tsc --noEmit` passes in the
Lovable copy.
