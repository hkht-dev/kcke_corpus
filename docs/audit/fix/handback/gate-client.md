# gate-client — hand-back

Package: the gate in the browser, the administrators' page, the browser lock suite.
Owns `src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*`,
`scripts/release/{e2e_lock,e2e_lock_nocookie}.cjs`, `scripts/release/locktest.sh`.

## State
- **Done** (follow-up run below). All 31 findings are marked (`docs/audit/fix/status/gate-client.jsonl`): **fixed 27, partly 1, needs-owner
  3**. Partly: A14-18 (the one list of device keys is done; a "shared computer" choice on the sign-in card waits for a
  decision). Needs-owner: A8b-07, A8b-27, A14-22. A15-02 is closed: me-data and highlights did its second half.
- Every request to the package is answered: qa-flows A11-12; lock-server A8a-04, A8a-09, A8a-10, A8b-13; qa-smoke
  A15-06 (passed on by lock-server, answered in `requests/lock-server--qa-smoke--A15-06.md`); me-page A8b-06 needed no
  answer.
- **Left (not mine to do):** the owner's decisions A8b-07 / A8b-27 and A14-22 (SQL written); lock-server's A8b-13
  step 3 waits for the owner's retention period; A8a-09 waits for the owner's choice (CAPTCHA, or links only for known
  addresses — the wording for the second is ready in the answer).

## Follow-up run (6 Dec 2026, from 09:19 UTC; scratch /tmp/claude-0/s/494554464780/scratchpad/b/gate-client, PORT_BASE 5670)
Four items, no finding of this package changed status (31 marked: fixed 27, partly 1, needs-owner 3, as before).
- **shared-build `sw-lock`** — `lockDevice()` (`access.ts`) posts `{ type: "vani-lock" }` to the service worker in
  control, after the pass is given back and before the caches are emptied, on every call (the same rule as the caches);
  `hasWindow` guard and `try`. `public/sw.js` then empties its data caches and keeps no answer to a request made before.
  Answered in `requests/gate-client--shared-build--sw-lock.md`.
- **me-page A8b-13** — `deleteMyAccount()` maps the database's refusal for the last administrator ("…without an
  administrator", 42501, `docs/owner/0005_lock_rules.sql:188`) to "Not done — the library would be left without an
  administrator. Make someone else an administrator first (Manage access)." Answered in
  `requests/gate-client--me-page--A8b-13.md`. The mock does not imitate the refusal yet: asked of lock-server in
  `requests/lock-server--gate-client--A8b-13-lastadmin.md` (then a browser case can follow).
- **shared-text (A10a-08)** — `AdminAccessPage.tsx`: crumb `"/me"` → `to.me()`, and "Back to the atlas" `"/"` →
  `to.home()` (import of `to` from `@/lib/refs`). `AccessGate.tsx`'s embed link `href="/"` is left: a plain anchor
  that opens the site in a new tab, and the lock suite checks that it is exactly "/".
- **design-css A9c-03 (coordinator's message)** — `Landing.tsx`: the sign-in watermark «वाणी» is the drawing
  `VaniWatermark` (`src/components/fonts/VaniWatermark.tsx`), the same two replacements as in `Home.tsx` (no `deva`
  / `font-semibold`; `mx-auto -my-[0.2775em] block h-[1.555em] w-auto`); aria-hidden wrapper and `aria-hidden` SVG,
  no text — the sign-in page still names nothing inside. The Devanagari 600 font file is no longer fetched there.
  A9c-03 is design-css's finding (still partly for the preload): its status line is not mine to write.
- **Lock suite** (`e2e_lock.cjs`, 67 → 69): "signed out: the watermark is a hidden drawing; no Devanagari text or font
  file on the sign-in page"; "sign-out: the service worker is told ("vani-lock") and no data cache is left" (the page's
  messages to the worker are noted in sessionStorage, which outlives the reload of the tab). Both seen to FAIL on a
  build without the two changes (run `work-old`: 67 passed, 2 failed — "drawing false · Devanagari text true · font
  files noto-serif-devanagari-devanagari-600-normal-….woff2"; "worker in control true · posted nothing"). Counts
  updated in `locktest.sh` (header), `docs/RELEASING.md` (§ table: Signed out 10, Sign-out 6).
- **Runs** (copy of `/home/user/v-atlas` given the current tree by `lovable/apply_overlay.mjs --no-pin` from a scratch
  view of this repository, so nothing was written here; built with `bunx vite build`):
  1. 09:20, the tree with the first three items, the suite of 67: server lock **188 passed, 0 failed**; browser lock
     **74 passed, 0 failed** (67 + 7), flows behind the lock 11/11 (the `14.5-catalogues` failure of the last run is
     gone), smoke behind the lock 132/132.
  2. old build + suite of 69 (`work-old`, smoke shortened to /me): 67 passed, 2 failed — the two new checks, as meant.
  3. 09:32–09:38, the whole current tree with all four items, the suite of 69: server lock **188 passed, 0 failed**;
     browser lock **76 passed, 0 failed** (69 + 7: the drawing true, no Devanagari text, no font file; the worker in
     control, `vani-lock` posted, no data cache left), flows behind the lock 11/11, smoke behind the lock 132/132.
- `npx tsc --noEmit -p .`: 0 errors after every change.

## Partly-done pass (third account, from 05:45 UTC 7 Dec 2026)

A14-18 → **needs-owner**. Built what can be built without changing where the login library keeps the session: the
privacy note on the sign-in card now says "On a shared computer, sign out when you finish: that removes your sign-in,
and what the site kept for you once it is saved in your account, from this browser." (`Landing.tsx`; says nothing about
the inside; checked by the lock suite's signed-out check). The "shared computer" checkbox itself is not built: on Lovable
the session lives in Lovable's generated client (`src/integrations/supabase/client.ts`, never edited by us), so a
per-tab sign-in would need a copy-to-sessionStorage trick on page hide that a reload cannot tell from closing the tab,
a crash leaves behind, and an e-mail link (new tab) loses — a promise the device cannot keep. Owner: decide whether the
choice is wanted at all; the sentence covers the need meanwhile.
Lock suite changes (this pass, see lock-server's hand-back): `e2e_lock.cjs` 69 → 71, `e2e_lock_nocookie.cjs` 7 → 9.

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
  tests a fix of this package was seen to FAIL on the release-14 build (runs old1–old4); checks that cover behaviour
  that was already right (lock-server A8a-04: embed frame, blocked while reading, make/remove admin, block/restore,
  add/remove address, history, header count, the pass asked for once) pass on both builds by nature, as does the guard
  "admin: no page errors while deciding". Waits are on conditions, not pauses; screenshots no longer stop a run; the
  search checks wait up to 90 s (a first search took 50 s at load ~110) and print the time.
- `locktest.sh`: ports one by one (PORT_DATA, PORT_MOCK, PORT_HARNESS, PORT_NOCOOKIE); the stage "flows behind the
  lock" (qa-flows A11-12: the core flows as the approved reader); the stage "smoke behind the lock" (qa-smoke A15-06:
  `scripts/qa/smoke.mjs --locked`, every address of the smoke test as the approved reader; `SMOKE_ONLY=<prefixes>` for
  a trial run); a failed flow or address fails the suite; a stop when the Lovable clone's own `.env` would build the
  published site with the gate off (A8a-04, names only).
- Foreign, small: `EmbedPage.tsx` (no hand-written figure), `explore/viz.tsx` ("Thirty-one years … 1947–1977"),
  `docs/LOVABLE_SUPABASE.md` §9 (`vani-access`, `vani-return`, `vani-farewell`, sign-out clears the device keys),
  `docs/RELEASING.md` (count and table of the browser suite, the flows and smoke stages, the own-settings stop).

## What the coordinator must do
- Release as usual: every release runs both lock suites. The browser one is now 69 + 7 checks (follow-up run), the core flows and the
  129 smoke addresses behind the lock: about 15 minutes at load ~25, 40 or more at load ~90. No new file in the
  Lovable tree; the gate files changed. On the whole current tree it passes but for one flow (next point).
- (Settled by 09:20 UTC: the flow passes behind the lock on the current tree, 11/11.) **Was, before the next release:** the flow `14.5-catalogues` (qa-flows' `scripts/qa/flows/knowledge.mjs`, finished
  package) fails on the current data — the stories domain "History / Sacred History" now comes in two files and the
  flow counts only the first. It stops the release twice (the flows stage and the lock suite's flows). The fix is in the
  flow (count every part listed under `shards` in `catalog/<name>/index.json`), not in the app:
  `requests/qa-flows--gate-client--A11-12.md`, "Later, 08:25 UTC".
- Owner: A8b-07 / A8b-27 need who runs the site and one contact address to publish (and whether conditions of use are
  wanted); A14-22 (idea): `docs/audit/fix/owner/gate-client--A14-22.sql`, only if waiting people may leave one line;
  applying `docs/owner/0005_lock_rules.sql` (lock-server) switches on "Withdraw my request", "Delete my account" and
  "Remove…" with no further release.
- A14-18's rest (a "shared computer" choice that keeps the sign-in for one tab) only if wanted: it changes where the
  login library keeps the session, and an e-mail link opens in a new tab, so the choice has to travel in the link.

## How the lock suite is run here (only two ports: 5344, 5345)
- Throwaway copy of the Lovable repository: /tmp/claude-0/s/770239987828/scratchpad/w5/gate-client/v-atlas
  (`cp -a /home/user/v-atlas …` at release 14; its gate files were byte-identical to this repository's).
- My gate files are copied into that copy's `src/features/me/`; then `scripts/release/locktest.sh` with
  `LOVABLE_DIR=<copy> WORK_DIR=<scratch>/work-<run>`, the mock on 5344, both harnesses on 5345 one after the other, a
  data server on a port the system picks (DATA_ORIGIN). New checks were run against the OLD build with the same mock and
  harness, to see them fail.
- The whole current tree behind the lock (step7): a second copy, `v-atlas-cur`, given the tree by
  `lovable/apply_overlay.mjs --no-pin` run from a scratch view of this repository (links to it, with `lovable/` copied,
  so that nothing is written here), then the same locktest.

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
- step4: stopped by me (my own run) to start again with the newer gate files.
- step5 (new build, suite of 67): 66/67 — the one failure was the first search's results after 50.7 s at load ~110
  (the wait is now 90 s); flows behind the lock 11/11 in 4 m 44 s; no cookie 7/7; the own-settings stop passed.
- adhoc2 (new build): 10/10 — the pass request leaves 0 ms apart from `my_access`; `my_access` asked once on a first
  load and once on a reload; the tab panel's ring; Undo keeps the focus.
- adhoc5 (mock with `MOCK_MIGRATION_0005=1`, the database after the owner's update): 5/5 — withdraw and delete sign
  out with their sentence, said once; the focus on "Keep …"; "Remove…" removes, the history line has no address.
- old4 (release-14 build, suite of 67): 43 passed, 24 failed — every check of a fix of this package fails there; the
  checks that pass are the coverage checks of A8a-04.
- A15-02 marked fixed after me-data's answer (07:40): the five tables are no longer read on every page load.
- step6 (new gate files on the release-14 copy, full locktest with the smoke stage, load ~25): 67/67, no cookie 7/7,
  flows 11/11 in 1 m 46 s; smoke behind the lock 122/129 — the seven are addresses this old copy cannot have
  (`/meaning/map`, `/songs/ragas`, `/songs/ragas/:id`, `/songs/moods/:id`, `/stage4`, `/stage4/:kind` are routes
  added after release 14; `/places/no-such-place` got its not-found screen since), not the lock or the stand-in.
- step7 (the whole current tree behind the lock, data as generated at 08:11, load ~20): browser suite 67/67, no cookie
  7/7, smoke behind the lock 129/129 (about 6 minutes), flows 10/11 — `14.5-catalogues` counts only the first file of
  the stories domain "History / Sacred History", which now comes in two parts that the page rightly joins (6,790 shown,
  3,395 in the first file). Not the lock and not the gate: written to qa-flows (`requests/qa-flows--gate-client--A11-12.md`,
  "Later, 08:25 UTC") and to the coordinator above.
