# Hand-back — package `plans` (roadmap U9, parts 2 and 3) — DONE

Started 6 Dec 2026, 08:18 UTC (first session, ended about 08:25 with the design and `device.ts`, `places.ts`, `kind.ts`);
continued 08:47 UTC by a second session, which finished it at 09:12 UTC. Owner of `src/features/plans/**` and
`scripts/qa/flows/audit-plans.mjs`. The package has no findings of its own (`slice.py plans --open`: 0); its work is the
roadmap item. No requests were addressed to it.

## What was built
**/plans — "Reading plans"** (menu: More → Reading plans; breadcrumb My Atlas › Reading plans), four sections:
1. **Continue where you stopped** — the last place in every book, talk, letter and song, on this device or another of
   the reader's, newest first: the work, the place inside it ("Bg. 2.13, paragraph 3 of the purport", "segment 7",
   "paragraph 12"), on which device ("on this phone", "on your Mac", or the name the reader gave it) and when ("20
   minutes ago"). The row leads back to the exact place (the address the tracker keeps, with `#p…`, `#S…`, `#st…`). A card
   on top — and on `/me`, under "Continue reading" — "You stopped on your Mac, 2 hours ago: … · Continue here" when the
   newest place of all was left on another device.
2. **Your plans** — each plan: text, pace, "day 12 of 90 · began …", a linear bar of what is read with a mark where the
   plan stands at the end of today (bar in the text's collection colour: verses / books; "On this day" in ink),
   the standing in words ("On pace. Today: 8 more verses." / "3 days ahead" / "2 days behind: 30 verses to read to be on
   pace by the end of today" / "Finished" / "its 90 days are over"), "Today's chapter" for chapter-a-day plans, and
   **"Next unread"** (first verse not read, in book order; for books the first chapter not opened). Begin again from
   today; Remove (asks first; what was read stays read).
3. **Start a plan** — text (5 scriptures; 17 prose books that read chapter by chapter, the same rule as the journeys'
   plans; "On this day, through a year"), pace (offered: Bg. a chapter a day / 30 / 90 days / a year; SB a canto a month /
   a year / two years; Cc. a chapter a day / a year / two years; Īśo a week / a mantra a day; NoI a text a day; books a
   chapter a day / 30 / 90 days; or any number of days 1–3,660), first day. At most 12 plans.
4. **Your devices** — this device (plain derived name, "Rename"), the other devices with when last heard from,
   "Forget" (removes its row; it returns if used again).

**Progress is not recorded anew**: verses and chapters count from the progress the site already keeps (`useProgress`,
synced, so reading on any device counts — before or during the plan). The one exception, "On this day", marks a day when
it is opened from the plan or marked by hand (the site keeps no other record of day pages).

**Across devices — no database change, nothing for the owner to apply.** The account's existing `saved_items` table
carries rows of a reserved kind `continue` (`src/features/plans/kind.ts`): `device:<random id>` per device (name in
`title`, newest place in `href`, the places as JSON in `note`, cut below the column's 20,000-character limit) and one
`plans` row (plans + removals as JSON). Each device sends only its own row; for every unit the newest place wins.
Plans merge per plan (newer copy wins; "On this day" marks joined); a removal is a tombstone kept half a year. Rows are
sent by the account sync (`syncNow`, as its last step, after its deletion check, with the same guard against a change of
account), by the page after a change, and once more by a keepalive request when the tab is hidden — the moment a reader
leaves one device for another. A browser that keeps nothing (private window) sends no device row. "Delete my data"
removes the rows with every other row (delete_my_data()); a device that saw the plans in the account and finds them gone
lets them go instead of sending them back; another account signing in on a device takes nothing of the first.

## Files
New (own): `src/features/plans/{kind,device,places,plans,account}.ts`, `{Continue,PlanCard,PlansPage,routes}.tsx`,
`scripts/qa/flows/audit-plans.mjs`.
Foreign, one-line Edits, each flagged `plans (U9)`:
- `src/features/me/sync.ts` — import of `ACCOUNT_KIND`; `fetchSaved` leaves the `continue` rows out of the bookmarks;
  `forgetTraces` also forgets the other devices' places and the plans; `syncNow` runs `syncContinue` last.
- `src/features/me/store.ts` — import; `cleanSaved` leaves `continue` rows out (also from an export file);
  `DEVICE_TRACES` lists `vani-continue` and `vani-plans` (sign-out removes them; "Export"/summary see them).
- `src/features/me/mydata.ts` — "Export my data" includes `readingPlans`.
- `src/features/me/MePage.tsx` — import + `<ContinueElsewhere/>` under "Continue reading".
- `src/components/Site.tsx` — import + `...plans` in the route list (routes live there, not in `src/App.tsx`).
- `src/components/shell/nav.ts` — menu entry "Reading plans" (More), icon BookMarked (already imported).
- `scripts/qa/smoke.mjs` — `["/plans", "plans"]`.

## Checked (exactly)
- Two devices against the mock login backend (`scripts/release/mock_login_backend.mjs` on port 5523; a scratch build
  made with it as the login service; two Playwright contexts signed in as the same made-up reader, a Mac and an iPhone
  user agent): 21 checks pass — A's row and places reach the account; the plan reaches it; B shows "You stopped on your
  Mac", A's place in the Gītā, A's plan, the Mac under devices, and the card leads to the place; no `continue` row among
  B's bookmarks; B removes the plan → the account and A lose it; B starts "On this day", A marks today, B sees it marked;
  another account signing in on B sees nothing of the first, and nothing went into its account; A sends its place
  without ever opening /plans (sync + keepalive on hide); no bookmark row is made; "Delete my data" on A leaves the
  account empty (no device row comes back); B then lets go of the plan and of A's places and does not send them back.
  0 console errors. Scripts: scratch `t/two.cjs`, `t/three.cjs`.
- Flows `audit-plans-continue`, `audit-plans-plan`, `audit-plans-days` (plain production build): desktop and phone,
  passed five times each before the file was moved into `scripts/qa/flows/`, and again on the final build.
- Smoke `/plans` (and `/me` after the edit): three themes, desktop and phone, pass. Screenshots at 1440 and 375 px
  (dark, light): nothing wider than the screen.
- `npx tsc --noEmit -p .` clean.

## Not checked
- The live database (owner check; the mock imitates its tables and rules). The flows with `--signin` behind the real lock
  harness (they need `scripts/release/locktest.sh`'s locked server; the coordinator's release run covers it).
- A real phone; Safari/Firefox; a tab that stays hidden for days (its keepalive is best-effort; the next sync sends again).
- Sign-out removes `vani-plans` even if a plan change made in the last ~1 s had not yet reached the account.

## For the coordinator / next
- Release note: "Reading plans (/plans): continue where you stopped on every device; plans with a pace; no database change."
- Docs-records: a feature-tracker row for /plans (the flows use row 8.4 meanwhile).
- Next: the home page's "Continue reading" could use `ContinueElsewhere` too (home's file); a plan's "Next unread" on the
  book contents page; the three remaining parts of U9 (part 1 provable sync is done by me-data/lock-server; part 4 restore
  exists).
