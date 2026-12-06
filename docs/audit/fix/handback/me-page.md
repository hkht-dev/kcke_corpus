# Hand-back — package `me-page` (finished 6 Dec 2026, 06:47 UTC)

Owner of: `src/features/me/{MePage,LoginPage,Ring,charts,routes}.tsx`. Scratch:
`/tmp/claude-0/s/770239987828/scratchpad/w5/me-page`. Ports 5340 / 5341 (both stopped).
Not mine: the data files of `src/features/me` (Tracker, mydata, offline, paths, stats, store, supabase, sync → me-data),
the gate files (gate-client, no-touch), `src/features/highlights/**` (highlights builder).

## Result: 17 findings — 15 fixed, 2 deferred (with plans), 0 left open
| Finding | Status | What |
|---|---|---|
| A7b-02 | fixed | "min today" (rounded down) + "min to go" (rounded up) = the daily goal |
| A11-19 | fixed | the daily goal is a row of its own inside the Today card |
| A15-10 | fixed | account card on a phone: name and status full width, buttons on their own row |
| A15-05 | fixed | a failed sync is one plain sentence by cause; the technical text only in the tooltip |
| A15-16 | fixed | "Not yet in your account: …" names what waits; bookmarks and the latest highlights marked (/me/highlights marks its cards too — highlights builder) |
| A7b-20 | fixed | focus back on the pencil after a note; on "Undo" after a removal; to the next row when Undo runs out |
| A7b-22 | fixed | Highlights & notes card with a link to /me/highlights |
| A13-18 | fixed | highlights on My Atlas; Continue reading keeps journey and place (me-data's Tracker), My Atlas follows the kept address |
| A10b-33 | fixed | a verse reopens at the paragraph reached (#pN), end to end |
| A7b-05 | fixed | saved books checked against the caches on open and on tab return; index cache capped (shared-build) |
| A7b-38 | fixed | "Next unread" per scripture begun + chapter strip with a spoken label |
| A7b-21 | fixed | "Show the last 12 months as a table" under the year calendar |
| A7b-27 | fixed | "Your data, plainly" lists everything recorded, device-only traces included; LOVABLE_SUPABASE.md §9 aligned (docs-guides) |
| A7b-40 | fixed | one-row jumps under the title; one "Nothing read yet" card for a new reader (empty page 5,749 → 4,702 px at 375) |
| A10a-06 | fixed | /login leads to My Atlas except where it is the optional sign-in form |
| A7b-39 | deferred | built: "Last week" card; plan for /me/year ("Your year in reading", for January) in the status line |
| A9a-30 | deferred | built: "On this device now: N texts … X MB"; plan for the offline library in the status line (staged after the lock work) |

## Files changed
- Mine: `src/features/me/MePage.tsx` (rewritten), `src/features/me/charts.tsx` (table under the calendar),
  `src/features/me/LoginPage.tsx` (rewritten). `Ring.tsx`, `routes.tsx` unchanged.
- New: `scripts/qa/flows/audit-me-page.mjs` — 11 flows (`--only audit-me`); `audit-me-A15-05-sync-sentence` runs only
  with `--signin` (the coordinator's lock harness).
- Foreign files: none edited by me. The highlights builder replaced the body of my `aiHighlight()` with their
  `isAiHighlight()` at my invitation (request below) — kept.
- Requests written (all answered or done): `requests/me-data--me-page--A13-18.md` (journey + place in `vani-last`:
  done in Tracker/paths), `requests/highlights--me-page--A13-18.md` (AI flag, title link wording, waiting mark: done),
  `requests/docs-guides--me-page--A7b-27.md` (done), `requests/shared-build--me-page--A7b-05.md` (done),
  `requests/gate-client--me-page--A8b-06.md` (note: my wording about the hosting's statistics; nothing to answer).

## How it was checked
- Builds: the shared tree did not build for a while (half-written `search/pagefind.ts` — `firstOfKind` gone while
  SearchPage still imports it — and `me/sync.ts` before `claimDevice` was written), so I built a private copy of
  `src/` in my scratch folder, patching only the copy (`overlay_build.sh`: an alias `firstOfKind` → `bestOfEachKind`;
  a no-op `claimDevice` while it was missing). Last builds 06:33 (plain) and 06:42 (locked) used the real me-data files.
- Type check: shared check 06:45:31 (after my last edit, 06:36) — no error in `src/features/me`.
- Plain build, 375 and 1440 px: scratch `check_me.cjs` 54/54, `check_week.cjs` 15/15, `check_resume.cjs` 3/3.
- Locked build pointed at the mock login backend (approved and admin, 375 px; sync aborted and refused):
  `check_locked.cjs` 25/25.
- Flows on the plain build: 10/10 pass, 1 skipped (needs `--signin`). Page test `smoke.mjs --only /me,/login
  --mobile`: 12/12.

## Notes for the coordinator
- The sync now retries a failed request for about 8 s before it reports (me-data); the A15-05 flow waits up to 20 s.
- The two half-written spots that kept the shared tree from building (06:12–06:42) are resolved at 06:47
  (`SearchPage.tsx` no longer imports `firstOfKind`; `sync.ts` exports `claimDevice`).
- If the owner switches the hosting's visitor statistics off (decision 8), remove the "The hosting" bullet in
  `PrivacySection` (search "visitor-statistics" in MePage.tsx).
- Not checked here: a real phone, the real login backend, the lock suites (the coordinator runs them at release).
