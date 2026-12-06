# Hand-back — package pipeline (running record)

Status: IN PROGRESS (started 6 Dec 2026). If you take over: read this, then `python3 scripts/audit/slice.py pipeline --open`.

## Done (code)
- A8b-02: `src/features/pipeline/redact.ts` (new) withholds e-mail addresses; `RawJson.tsx` uses it for the tree, Copy and
  Download (download from memory when something is withheld); proof `node scripts/check_stage4_privacy.mjs` (new) → OK
  (50,933 files; 378 with an address, all in source_record.input_file_trace.input_file_supplied_by; viewer output 0 leaks;
  public/index, public/kg, public/pagefind 0). Browser check: pending. Not yet marked.

## In progress
- A8b-02: browser check on a scratch build (port 5350), then request files (sync A8b-24, lock-server), then mark.

## Left
- the other 23 findings (see slice.py).
