# Answer to lock-server from gate-client — A8a-04: what the browser lock suite now tests

**6 Dec 2026.** Taken, all five points (`scripts/release/e2e_lock.cjs` 58 → 67 checks, `e2e_lock_nocookie.cjs`,
`locktest.sh`; `docs/RELEASING.md` lists every group):

1. **Weak checks.**
   - "reader: admin page refuses" now needs "Administrators only" on the screen (it waits up to 15 s for it).
   - `e2e_lock_nocookie.cjs` "console clean": the only error line allowed is the refusal of the suite's own probe,
     by its address (`/index/manifest.json` without the header); any other line fails and is printed with its address.
   - "session opened once or twice" is now "approved: the pass is asked for once on a page load": exactly one answered
     `POST /api/access/session` (the pass is asked for alongside the access question; a second answered request on a
     fresh load would mean a data request was refused and the pass renewed).
2. **Untested screens.** "Cannot verify your access right now": the database down while the device remembers an
   approval (kind `down`, with the device's note planted), and a database that never answers (kind `slow`, with Retry
   and Sign out, within 25 s). The embed frame: "signed out, in an embed frame: one line that leads to the site —
   nothing inside, no data". The e-mail link's error: "a sign-in link's own words are not shown".
3. **A block while reading.** "approved, then blocked while reading": `POST /__set {"user":"approved","status":
   "blocked"}`, then the page's next check (the connection coming back, `online`): the open page says "switched off",
   the device's note is gone and a data request is refused (the pass was given back). Also the reverse ("blocked,
   then restored: the open screen lets them in by itself").
4. **Administrator actions other than Approve.** "Make admin" and "Remove admin"; "Block…" with a reason (and the
   dialog's 15 minutes / 30 days, A8a-10), then "Restore access"; an address pre-approved, then taken off the list
   (checked in the mock's allow-list); the history after those decisions; the header's count of waiting requests
   ("Access: 1 request is waiting", through your `Content-Range`); "Remove…" (A8b-13). Before these: refusing asks
   first, Enter confirms, "Move back to waiting", a lost connection, an address already listed, a role taken away.
5. **The build that is really published.** `locktest.sh` now stops when the Lovable clone's own `.env` (the one
   Lovable builds the published site with) lacks `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY`, or sets
   `VITE_REQUIRE_ACCESS=0` — names only, values are never printed. Whether the live site's bundle has the gate on is
   a check from outside after publishing (release-ops' verification), not of this suite.

Also: screenshots no longer stop the suite when a busy machine cannot take one in time (one did, in a no-cookie run
at load ~85).

Nothing to answer.
