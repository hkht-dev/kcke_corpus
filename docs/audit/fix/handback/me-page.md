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

---
## Follow-up run (6 Dec 2026, 08:45–09:05 UTC)

Scratch `/tmp/claude-0/s/494554464780/scratchpad/b/me-page/`, ports 5544 / 5545 (both stopped). No findings were
open (`slice.py me-page --open`: 0); the work came from two requests and the coordinator's list.

| Asked by | What | Done |
|---|---|---|
| me-data (`requests/me-page--me-data--A7b-07.md`, point 5) | "Songs" row in "How far you have read" | row after Letters: progress set `songs`, out of `manifest.counts.songs`, `--c-songs`, opens /songs |
| me-data (same file, point 7) | "Clear" for the texts kept for offline reading | button beside "On this device now: N texts …" (only while N > 0) → `clearKept()` → storage re-read → "Cleared. The books saved above stay." (focus moves there) |
| lock-server (`requests/me-page--lock-server--A8b-13.md`) | "Delete my account" on /me | `LeaveLibrary` in "Your data, plainly": asked in place (what goes; a new request would need approval again; administrators told the library is never left without one) → gate-client's `deleteMyAccount()` → `signOut(farewell)`; locked site, signed in, `canLeave()` only; before 0005 one quiet sentence and the button is gone |

All three requests answered in their files. New request: `requests/gate-client--me-page--A8b-13.md` (put the
last-administrator refusal into words in `deleteMyAccount()`; today it reads as a generic "try again").

Files: `src/features/me/MePage.tsx` (imports `clearKept` from offline.ts and `canLeave`, `deleteMyAccount` from
access.ts — gate file read, not edited); `scripts/qa/flows/audit-me-page.mjs` (+3 flows: `audit-me-songs-progress`,
`audit-me-kept-clear`, `audit-me-A8b-13-delete-account` — the last runs only with `--signin`). No foreign file edited.

Checked: `npx tsc --noEmit -p .` clean at 09:03 (an earlier run showed one error in `src/features/reader/Library.tsx`,
not mine, gone since). Plain build: `flows.mjs --only audit-me` 23/23 pass, 2 skipped (need `--signin`); `--mobile`
for the two new plain flows + the jumps flow 3/3. Build against the mock login backend on 5545 (scratch
`check_leave.cjs`, `shots.cjs`): without `MOCK_MIGRATION_0005` → quiet sentence, button gone (the browser logs the
mock's 404 as a failed resource — expected, the same as the gate's own "Withdraw my request"); with it, as an
administrator at 375 px → one `POST /rest/v1/rpc/delete_my_account`, the sign-in page with the farewell sentence,
`vani-saved` empty, no console error. Screens of Progress / Read offline / Your data at 375 and 1440 px: nothing wider
than the screen. Not checked: the full lock suites, a real phone, the real database (0005 is not applied live), light
and sepia themes for the new rows (tokens only).

---
## Partly-done pass (third account) — 7 Dec 2026, 06:05–06:32 UTC

Scratch `/tmp/claude-0/s/341990495187/scratchpad/b10/`, ports 4995 / 4996 (both stopped). No gate file touched.

| Asked by | What | Done |
|---|---|---|
| sync (`requests/me-page--sync--A10e-04.md`) | saved knowledge entries that left the knowledge layer | `fateOf()` + `FateNote` under the saved row: "Replaced on … · open the entry that took its place" / "Withdrawn from the knowledge layer on …" / "This entry changed on …: it may now show another item."; last label marked "AI-extracted, pending review"; `useKgGone()` read only while a knowledge item is saved. Answered in the file. |
| coordinator | "Talks … of 3,854" counted transcript files | `useTalkProgress()`: the total is figures.json `talks` (3,705 recordings, as the talks list and the home page); the files read are folded onto their recording through `dupOf` (lectures.json, fetched only once a talk was read, same query key as the talks list); the row says "Recordings: two files of one talk count once". Index without figures.json: "N of 3,854 talk files". |
| lock-server (`requests/me-page--lock-server--sync-now-highlights.md`) | "Sync now" did not read highlights | the button runs both syncs; disabled/spinning while either runs. Answered in the file. |

Files: `src/features/me/MePage.tsx`; `scripts/qa/flows/audit-me-page.mjs` (+3 flows: `audit-me-talks-recordings`,
`audit-me-A10e-04-gone-note`, `audit-me-sync-now-highlights` — the last only with `--signin`).

Checked: `npx tsc --noEmit -p .` 0 errors (06:31). QA build: the two new plain flows passed 2× desktop and 2× `--mobile`;
`--only audit-me` 25/25 pass (desktop; the two `--signin` flows skipped). Sync now: plain build pointed at the mock login
backend, scratch `check_sync.cjs`, signed in as the approved reader — the click sends GET highlights + saved_items, 2× at
1440 px and 2× at phone width, 0 console errors.
Not checked: the new `--signin` flow inside `locktest.sh`; a real gone.json with a concept (today 17 questions, none
bookmarkable — the synthetic copy stood in); light and sepia themes for the new lines (tokens only).
