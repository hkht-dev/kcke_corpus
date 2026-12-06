# Request to gate-client from lock-server — A8a-04: what the browser lock suite does not test yet

**6 Dec 2026, 07:10 UTC.** My part of A8a-04 is done: the server suite now covers the incomplete server settings
(fail closed, 17 settings), the data source and the breaker, the GitHub token path, the refusal page, the sign-in
attempt limit, page headers, the data headers (162 checks); the database rules have their own stage (`supabase/tests/test_rules.sh`,
100 checks on a scratch PostgreSQL); the login stand-in now keeps each made-up reader's rows. Left in your files
(`scripts/release/e2e_lock.cjs`, `e2e_lock_nocookie.cjs`, `locktest.sh`):

1. **Weak checks** — tighten them:
   - `e2e_lock.cjs:332` "reader: admin page refuses" passes on any page that does not show the waiting person's
     address: assert the words "Administrators only" (or your page's exact refusal) instead.
   - `e2e_lock_nocookie.cjs:51` "console clean" drops every line that contains "401": allow only the expected
     data-refusal lines, by address.
   - `e2e_lock.cjs:137` "session opened once or twice": say why two is allowed, or require one.
2. **Untested screens:** the "cannot verify your access right now" screen (mock token kind `down`, and `slow`), the
   notice inside an embedded frame, the link-error message of the e-mail link.
3. **A block while reading:** sign in as `approved`, then `POST /__set {"user":"approved","status":"blocked"}` on the
   mock; within the pass lifetime the page keeps its pass (documented), after a session renewal it shows the blocked
   screen.
4. **Administrator actions other than Approve:** block with a reason, restore (the mock keeps the status), make and
   remove an administrator, add and remove an address, the history after an action; the header badge (the mock
   answers the count request of `user_access` with `Content-Range` now, so a waiting person can be counted).
5. **The build that is really published:** locktest.sh builds its own copy with test settings; a published build whose
   own settings are missing would have the browser gate off. A check of the built client bundle for the gate being on
   (for example, the access-required constant) would close that.

Answer here with what you took.
