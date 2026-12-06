# gate-client — hand-back

Package: the gate in the browser, the administrators' page, the browser lock suite.
Owns `src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*`,
`scripts/release/{e2e_lock,e2e_lock_nocookie}.cjs`, `scripts/release/locktest.sh`.

## State
- **Done.** Every finding of the package is marked (`docs/audit/fix/status/gate-client.jsonl`); every request to the
  package is answered (qa-flows A11-12; lock-server A8a-04, A8a-09, A8a-10, A8b-13; me-page A8b-06 needed no answer).
- **Left (not mine to do):** owner decisions A8b-07 / A8b-27 and A14-22 (SQL written); me-data's half of A15-02
  (request filed); lock-server's A8b-13 step 3 waits for the owner's retention period; A8a-09 waits for the owner's
  choice.

## What changed
- `access.ts`, `pass.ts`, `AccessGate.tsx`: time limits (database 10 s, sign-in 10 s, pass 12 s); one "Cannot verify
  your access right now" screen for every failure after sign-in (plain cause, when the last clear answer came, Retry,
  Sign out, a retry by itself); the device's note never opens the app while the service fails and the device is online
  (A14-14); a refused token is renewed once, then "Your sign-in has run out" on the sign-in page; the pass is asked for
  alongside the access question on the first check of a page load, and a page load asks the access question once
  (a sign-in event for the account the running check already looks at is not asked again — A15-02); waiting/blocked
  screens poll every half minute / minute and say so; the return address keeps its #fragment and is forgotten at
  sign-out; sign-out (and a device that loses its approval, and another account approved on the device) clears the
  five device keys; the offline note holds only `{uid, at}`; words from a sign-in link's address are never shown.
  New (lock-server A8b-13): "Withdraw my request" (waiting) / "Delete my account" (blocked), asked in place, then
  `delete_my_account` and a sign-out that keeps nothing, with one sentence on the sign-in page (`vani-farewell`,
  sessionStorage, one load); while the database lacks the function (live today) a quiet sentence, no error.
- `Landing.tsx`: "What is kept about you" (closed note, names nothing inside), notices, keyboard focus on the card,
  12 px / 44 px on phones.
- `AdminAccessPage.tsx`, `accessAdmin.ts`: "Refuse…" asks first (reason, "Leave waiting"); "Move back to waiting";
  Undo for ten seconds; plain sentence when the connection drops; a lost role drops the lists and asks the access again
  (an empty allow-list or history is believed only once the role is confirmed; a 42501 refusal written for people is
  shown, not taken for a lost role); focus after every decision, a visible ring on the tab panel, Enter confirms the
  dialog; per-address outcome of pre-approving; an invitation to copy; the page as wide as My Atlas; 12 px badges, 44 px
  chips, four tabs that fit at 375 px, one primary. New: the Block dialog says what the lock does (15 minutes; 30 days
  offline — lock-server A8a-10); "Remove…" per person (A8b-13: `admin_remove_person`; a quiet notice while the
  database lacks it); the history words `remove_account` without an address.
- `e2e_lock.cjs`: 35 → 67 checks; `e2e_lock_nocookie.cjs`: console errors allowed only by address. Every check that
  tests a fix of this package was seen to FAIL on the release-14 build (runs old1, old2, old3, old4); checks that cover
  behaviour that was already right (lock-server A8a-04: embed frame, blocked while reading, make/remove admin,
  block/restore, add/remove address, history, header count) pass on both builds by nature, as does the guard "admin:
  no page errors while deciding". Waits are on conditions, not pauses (load 70–100 on this machine); screenshots no
  longer stop a run; the search checks wait up to 45 s (they print the time).
- `locktest.sh`: ports one by one (PORT_DATA, PORT_MOCK, PORT_HARNESS, PORT_NOCOOKIE); the stage "flows behind the
  lock" (qa-flows A11-12: ten core flows as the approved reader; a failed flow fails the suite); a stop when the
  Lovable clone's own `.env` would build the published site with the gate off (A8a-04, names only).
- Foreign, small: `EmbedPage.tsx` (no hand-written figure), `explore/viz.tsx` ("Thirty-one years … 1947–1977"),
  `docs/LOVABLE_SUPABASE.md` §9 (`vani-access`, `vani-return`, `vani-farewell`, sign-out clears the device keys),
  `docs/RELEASING.md` (count and table of the browser suite, the flows stage).

## What the coordinator must do
- Release as usual: every release runs both lock suites (now 67 + 7 checks and the ten flows; about 30 minutes on a
  machine with load ~90). No new file in the Lovable tree; the gate files changed.
- Owner: A8b-07 / A8b-27 need who runs the site and one contact address to publish (and whether conditions of use are
  wanted); A14-22 (idea): `docs/audit/fix/owner/gate-client--A14-22.sql`, only if waiting people may leave one line;
  applying `docs/owner/0005_lock_rules.sql` (lock-server) switches on "Withdraw my request", "Delete my account" and
  "Remove…" with no further release.
- me-data: `docs/audit/fix/requests/me-data--gate-client--A15-02.md` (the five tables pulled on every page load).

## How the lock suite is run here (only two ports: 5344, 5345)
- Throwaway copy of the Lovable repository: /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client/v-atlas
  (`cp -a /home/user/v-atlas …` at release 14; its gate files were byte-identical to this repository's).
- My gate files are copied into that copy's `src/features/me/`; then `scripts/release/locktest.sh` with
  `LOVABLE_DIR=<copy> WORK_DIR=<scratch>/work-<run>`, the mock on 5344, both harnesses on 5345 one after the other, a
  data server on a port the system picks (DATA_ORIGIN). New checks were run against the OLD build (work-baseline) with
  the same mock and harness, to see them fail.

## Log
- start: scratch folder /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client; ports 5344, 5345.
- baseline (release-14 copy, old suite): 42 passed, 0 failed.
- old1 (old build, suite of 49): every one of the 14 new gate checks FAILS.
- step2 (new build): 54 of 58 + 7 of 7; the 4 failures were in the checks (an expected sentence, three timing races
  under load), fixed in the suite; the product behaved.
- old2 (old build, suite of 58) and old3 (old build, the admin checks alone): all 22 new fix checks FAIL there.
- step3 (new build, full locktest): 53 of 58 (five timing failures at load ~99), flows behind the lock 11/11 in
  5 m 26 s, no cookie 7/7. step3b (the suite with condition waits): 58/58.
- adhoc (new build, checks that are not lock checks): sign-in card sentences 3/3, pass alongside the access question,
  pre-approve outcomes and invitation; two checks of the script itself were wrong (fixed and run again in adhoc2).
- requests from lock-server arrived at 07:03 (A8a-04, A8a-09, A8a-10, A8b-13): built, suite 58 → 67.
