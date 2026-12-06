# Hand-back — package `plans` (roadmap U9, parts 2 and 3) — IN PROGRESS

Started 6 Dec 2026, 08:18 UTC (first session, ended about 08:25); continued 08:47 UTC by a second session.
Owner of `src/features/plans/**` and `scripts/qa/flows/audit-plans.mjs`.
Scratch `/tmp/claude-0/s/494554464780/scratchpad/b/plans` (ports 5522 / 5523).

## Done
- Design (no database change): the place a reader stopped travels in the account's existing `saved_items` table —
  one row per device of the reserved kind `continue` (`item_id` "device:<id>", places as JSON in `note`, kept under
  the 20,000-character limit) and one row `plans` (the reading plans as JSON). `src/features/plans/kind.ts`.
- `device.ts` (this device: random id + a plain name), `places.ts` (places per book / chapter / talk / letter / song
  from what the tracker already keeps), `plans.ts` (plans as plain data, schedule, standing, merge between devices),
  `account.ts` (sync of the rows; keepalive when the tab is hidden; forget on change of account / delete).
- Foreign one-line edits (flagged `plans (U9)`): `src/features/me/sync.ts` (fetchSaved leaves the `continue` rows out
  of the bookmarks; forgetTraces forgets plans and places; syncNow runs the plans step last, after the deletion check),
  `src/features/me/store.ts` (cleanSaved leaves `continue` rows out; DEVICE_TRACES lists `vani-continue`, `vani-plans`
  so that signing out removes them).

## In progress
- The page `/plans` (continue where you stopped; your plans; start a plan; your devices).

## Left
- Routes, menu, smoke address; a two-device check against the mock login backend; the flow file.
