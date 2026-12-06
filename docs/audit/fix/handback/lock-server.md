# lock-server — hand-back (running record)

Package: the server lock, the data proxy, the database rules, the server lock suite and its mock login.
Owns `lovable/**`, `supabase/**`, `scripts/release/{test_server_lock.sh,mock_login_backend.mjs,harness.mjs,harness.env.example}`.

## State
- **In progress:** marking A15-13, A8a-09; next the database migration 0005 (A7b-14, A8a-07, A8a-12, A8a-13, A8b-13,
  A7b-28) tested on a scratch PostgreSQL, then O-01/A8b-25 headers, A15-07 browser round trip, the rest.
- **Done (marked):** A8a-01 fixed · A8a-14 fixed · A8a-03 fixed · A8b-01 needs-owner (token path prepared and tested
  against a stand-in) · request `lock-server--pipeline--A8b-02` answered (done: stage 4 addresses withheld by the proxy).
- **Code in place (in the repository):** `lovable/overlay/src/vani/server/access.ts` (fail closed; header-or-cookie;
  exact Pagefind library list; refusal page for navigations; refused sign-in attempts limited per address),
  `lovable/overlay/src/vani/server/data-proxy.ts` (breaker per source after 3 refusals in a row; GitHub 404 hint;
  stage 4 e-mail addresses withheld), `scripts/release/{test_server_lock.sh,harness.mjs,mock_login_backend.mjs}`
  (152 checks; GitHub stand-in; mock keeps rows per reader), `lovable/overlay/.env.example`,
  `docs/LOVABLE_SUPABASE.md` §5/§7 (lock table, status line, settings row — docs-records' file, three exact edits).

## How to test (exactly what I ran)
- Throwaway Lovable copy: `/tmp/claude-0/s/770239987828/scratchpad/w5/lock-server/v-atlas` (tar copy of
  /home/user/v-atlas without node_modules/.output; node_modules linked entry by entry). Server files copied in from
  `lovable/overlay/src/vani/server/`, plus `src/features/pipeline/redact.ts`; `bunx vite build` (≈60 s); `bunx tsc --noEmit` (exit 0).
- Data server: `node scripts/qa/serve.mjs --dist <scratch>/empty --port 5346 --host 127.0.0.2` (a second loopback
  address, so that only my two ports are used).
- `WORK_DIR=<scratch>/work PORT_BASE=5344 DATA_ORIGIN=http://127.0.0.2:5346 bash scripts/release/test_server_lock.sh <copy>/.output`
  → mock on 127.0.0.1:5346, harness on 127.0.0.1:5347. Result **152 passed, 0 failed** (≈50 s on the loaded machine).
- The same suite on the released bundle of release 14 (`/home/user/v-atlas/.output`, read only): 55 failures — the
  faults of A8a-01, A8a-03, A8a-09, A8a-14, A15-13 reproduced.

## Log
- 05:50 start: scratch folder created; ports 5346, 5347.
- 06:12 A8a-01, A8a-14, A8a-03 fixed and ported; A8b-01 marked needs-owner.
- 06:40 stage 4 e-mail redaction in the proxy (pipeline's request) ported; 152/152.
