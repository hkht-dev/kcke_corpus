# gate-client — hand-back (running record)

Package: the gate in the browser, the administrators' page, the browser lock suite.
Owns `src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*`,
`scripts/release/{e2e_lock,e2e_lock_nocookie}.cjs`, `scripts/release/locktest.sh`.

## State
- **In progress:** the final run of the lock suite on the throwaway copy (step3: 58 + 7 checks + the new stage
  "flows behind the lock"), then the checks that are not lock checks (adhoc), then the last marks.
- **Done and marked:** A14-01, A14-02, A14-03, A14-04, A14-05, A14-12, A14-14, A14-15, A14-16, A14-20, A8b-17, A8a-26,
  A8b-06, A7b-32, A10c-12 (fixed); A14-18 (partly); A8b-07, A8b-27, A14-22 (needs-owner).
- **Done, marked after step3/adhoc:** A14-06, A14-07, A14-08, A14-09, A14-13, A14-19, A14-21, A14-23, A8a-25, A8a-08,
  A14-10, A15-02 (partly).

## What changed
- `access.ts`, `pass.ts`, `AccessGate.tsx`: time limits (database 10 s, sign-in 10 s, pass 12 s); one "Cannot verify
  your access right now" screen for every failure after sign-in (plain cause, when the last clear answer came, Retry,
  Sign out, a retry by itself); the device's note never opens the app while the service fails and the device is online
  (A14-14); a refused token is renewed once, then "Your sign-in has run out" on the sign-in page; the pass is asked for
  alongside the access question on the first check of a page load; waiting/blocked screens poll every half minute /
  minute and say so; the return address keeps its #fragment and is forgotten at sign-out; sign-out (and a device that
  loses its approval, and another account approved on the device) clears the five device keys; the offline note holds
  only `{uid, at}`; words from a sign-in link's address are never shown.
- `Landing.tsx`: "What is kept about you" (closed note, names nothing inside), notices, keyboard focus on the card,
  12 px / 44 px on phones.
- `AdminAccessPage.tsx`, `accessAdmin.ts`: "Refuse…" asks first (reason, "Leave waiting"); "Move back to waiting";
  Undo for ten seconds; plain sentence when the connection drops; a lost role drops the lists and asks the access again
  (an empty allow-list or history is believed only once the role is confirmed); focus after every decision, a visible
  ring on the tab panel, Enter confirms the dialog; per-address outcome of pre-approving (new / already listed / waiting
  → let in / approved / blocked → stays blocked); an invitation to copy; the page as wide as My Atlas; 12 px badges,
  44 px chips, four tabs that fit at 375 px, one primary.
- `e2e_lock.cjs`: 35 → 58 checks. Every new check that tests a fix was seen to FAIL on the release-14 build (runs old1,
  old2, old3) — except one guard, "admin: no page errors while deciding", which by nature passes on any build that does
  not crash. `open()` now waits (at most 25 s) for a splash to go, and the verse, sign-out, admin-list and reader checks
  wait for their page instead of a fixed pause: on a machine with load ~70 some old checks failed only because the page
  was still loading. "reader: admin page refuses" now requires the refusal on the screen (stronger).
- `locktest.sh`: ports one by one (PORT_DATA, PORT_MOCK, PORT_HARNESS, PORT_NOCOOKIE; the two harnesses run one after
  the other, so two ports are enough with DATA_ORIGIN); the new stage "flows behind the lock" asked by qa-flows (A11-12).
- Foreign, small: `EmbedPage.tsx` (no hand-written figure), `explore/viz.tsx` ("Thirty-one years … 1947–1977"),
  `docs/LOVABLE_SUPABASE.md` §9 (`vani-access`, `vani-return`, sign-out clears the device keys), `docs/RELEASING.md`
  (count and table of the browser suite).

## What the coordinator must do
- Release as usual: every release runs the lock suites; the gate files changed (no new file).
- Owner: A8b-07 / A8b-27 need who runs the site and one contact address to publish (and whether conditions of use are
  wanted); A14-22 (idea): `docs/audit/fix/owner/gate-client--A14-22.sql`, only if waiting people may leave one line.
- me-data: `docs/audit/fix/requests/me-data--gate-client--A15-02.md` (the five tables pulled on every page load).

## How the lock suite is run here (only two ports: 5344, 5345)
- Throwaway copy of the Lovable repository: /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client/v-atlas
  (`cp -a /home/user/v-atlas …` at release 14; its gate files were byte-identical to this repository's).
- My gate files are copied into that copy's `src/features/me/`; then `scripts/release/locktest.sh` with
  `LOVABLE_DIR=<copy> WORK_DIR=<scratch>/work`, the mock on 5344, both harnesses on 5345 one after the other, and a
  data server on a port the system picks (DATA_ORIGIN). New checks were run against the OLD build (work-baseline) with
  the same mock and harness, to see them fail.

## Log
- start: scratch folder /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client; ports 5344, 5345.
- baseline (release-14 copy, old suite): 42 passed, 0 failed.
- old1 (old build, suite of 49): every one of the 14 new gate checks FAILS.
- step2 (new build): 54 of 58 + 7 of 7; the 4 failures were in the checks (an expected sentence, three timing races
  under load), fixed in the suite; the product behaved.
- old2 (old build, suite of 58) and old3 (old build, the admin checks alone): all 22 new fix checks FAIL there.
