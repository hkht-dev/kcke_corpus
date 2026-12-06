# gate-client — hand-back (running record)

Package: the gate in the browser, the administrators' page, the browser lock suite.
Owns `src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*`,
`scripts/release/{e2e_lock,e2e_lock_nocookie}.cjs`, `scripts/release/locktest.sh`.

## State
- **In progress:** step 1 — pass.ts (time limit, server's admin flag), then access.ts (A14-01/02/04/10/14/15/16,
  A8a-08, A8b-17, A15-02, A14-12), AccessGate.tsx (A14-03/12/15/20), Landing.tsx (A8b-06, A7b-32, A8b-07, A14-05,
  A8a-26). Step 2 — AdminAccessPage.tsx + accessAdmin.ts (A14-06/07/08/09/13/19/21/23, A8a-25). Step 3 — new checks in
  e2e_lock.cjs, run on the throwaway copy. Step 4 — foreign one-liners (MePage privacy bullet, LOVABLE_SUPABASE §9,
  A10c-12 menu/embed figures), ideas.
- **Done:** —
- **Left:** all 31 findings.

## How the lock suite is run here (only two ports: 5344, 5345)
- Throwaway copy of the Lovable repository: /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client/v-atlas
  (`cp -a /home/user/v-atlas …` at release 14; its gate files were byte-identical to this repository's).
- My gate files are copied into that copy's `src/features/me/`; then `scripts/release/locktest.sh` with
  `LOVABLE_DIR=<copy> WORK_DIR=<scratch>/work`, the mock on 5344, both harnesses on 5345 one after the other, and a
  data server on a port the system picks (DATA_ORIGIN).

## Log
- start: scratch folder /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client; ports 5344, 5345.
