# gate-client — hand-back (running record)

Package: the gate in the browser, the administrators' page, the browser lock suite.
Owns `src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*`,
`scripts/release/{e2e_lock,e2e_lock_nocookie}.cjs`, `scripts/release/locktest.sh`.

## State
- **In progress:** verifying step 1 + 2 on the throwaway copy (browser lock suite, now 58 + 7 checks), then marking.
- **Done (code written, type check clean):** access.ts, pass.ts, AccessGate.tsx, Landing.tsx (step 1);
  AdminAccessPage.tsx, accessAdmin.ts (step 2); 23 new checks in e2e_lock.cjs (each seen FAIL once on the old build:
  the 14 gate checks in run `old1`; the 9 admin checks pending); locktest.sh (ports one by one, count);
  foreign one-liners: EmbedPage.tsx (no hand-written figure), explore/viz.tsx ("Thirty-one years, 1947–1977"),
  LOVABLE_SUPABASE.md §9 (`vani-access`, `vani-return`, sign-out clears the device keys), RELEASING.md (check table).
- **Left:** marking every finding once the suite is green; A14-22 SQL is for the owner (see below).

## What the coordinator must do
- Release: the gate files and `lovable/overlay` are unchanged in kind (no new file); the suite is run by every release.
- Owner decision A14-22 (idea): `docs/audit/fix/owner/gate-client--A14-22.sql` — apply only if waiting people may
  leave one line for the administrators; the app works the same before and after.
- Owner: A8b-07 / A8b-27 need an operator name and a contact (and, if wanted, conditions of use) that only the owner
  can give; until then the sign-in page carries the plain "What is kept about you" note.
- me-data: request `docs/audit/fix/requests/me-data--gate-client--A15-02.md` (the five tables pulled on every load).

## How the lock suite is run here (only two ports: 5344, 5345)
- Throwaway copy of the Lovable repository: /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client/v-atlas
  (`cp -a /home/user/v-atlas …` at release 14; its gate files were byte-identical to this repository's).
- My gate files are copied into that copy's `src/features/me/`; then `scripts/release/locktest.sh` with
  `LOVABLE_DIR=<copy> WORK_DIR=<scratch>/work`, the mock on 5344, both harnesses on 5345 one after the other, and a
  data server on a port the system picks (DATA_ORIGIN). New checks were run once against the OLD build
  (work-baseline) with the same mock and harness, to see them fail.

## Log
- start: scratch folder /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client; ports 5344, 5345.
- baseline (release-14 copy, old suite): 42 passed, 0 failed.
- old1 (old build, new suite of 49): every one of the 14 new gate checks FAILS on the old build, as it should; some
  older checks also failed there only because the machine was heavily loaded (load average ~70 on 4 cores): `open()`
  now waits for a splash to go (at most 25 s) and the verse and sign-out checks wait for their page — same conditions.
