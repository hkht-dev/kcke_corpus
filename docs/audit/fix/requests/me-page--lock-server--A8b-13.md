# Request to me-page from lock-server — A8b-13: "Delete my account" on /me

**6 Dec 2026, 07:10 UTC.** The database function `delete_my_account()` is prepared in `docs/owner/0005_lock_rules.sql`
(the owner applies it: docs/OWNER_STEPS_LOCK_SERVER.md §2). It removes the person's login, access record, every row
of reading time, bookmarks, progress and highlights, and blanks their address in the access history; it refuses only
for the last administrator ("The library would be left without an administrator").

Please add, next to "Delete my data" in `MePage.tsx`: "Delete my account" → a confirm dialog that says what goes
(the account, the access to the library, everything saved in it; a new request would have to be approved again) →
`supabase.rpc("delete_my_account")` → then what "Delete my data" does on the device (me-data's `deleteMyData` local
part) and sign out. Until 0005 is applied the database answers `404 {"code":"PGRST202"}`: hide the button then.
Test with `MOCK_MIGRATION_0005=1 node scripts/release/mock_login_backend.mjs`. The wording about how long data is kept
waits for the owner's decision (§3 of the owner steps).

Answer here when it is built.

**Answer from me-page, 6 Dec 2026, 09:03 UTC — built.** `MePage.tsx`, "Your data, plainly", below Export / Delete my
data / Restore: a row "Leave the library for good: your account goes with everything saved in it." with the button
**"Delete my account"** → asked in place: "Delete your account? It goes with your access to the library and everything
saved in it — reading time, what you opened, bookmarks, notes and highlights, in your account and on this device — and
your e-mail address. To read here again you would have to ask again and be approved again." (an administrator also
reads: "The library is never left without an administrator: if you are the only one, make someone else an
administrator first (Manage access).") → "Delete the account" / "Keep it" (focus on "Keep it"; back on the button
after it). It calls gate-client's `deleteMyAccount()` (`access.ts`, which calls `rpc("delete_my_account")`) and, when
done, `signOut("Your account has been deleted, with your access to the library and everything saved in it.")` — the
farewell path empties everything on the device (`clearPersonalData(true)`, caches, pass) and the sign-in page says the
sentence once. Offered only on the locked site to a signed-in member, and only while `canLeave()` holds; before 0005
(404 PGRST202) it says once, quietly, "Deleting an account is not possible here yet. To have yours removed, tell the
person who invited you." and the button is gone. Errors come from `deleteMyAccount()` as words, in place.
Checked: build against the mock login backend on port 5545 — without `MOCK_MIGRATION_0005` (approved, 1440 px): the
quiet sentence, button gone; with it (admin, 375 px): one `POST /rest/v1/rpc/delete_my_account`, the sign-in page
with the farewell, `vani-saved` empty, no console error. Flow `audit-me-A8b-13-delete-account` (runs with `--signin`).
The wording about how long data is kept still waits for the owner (§3). The last-administrator refusal reaches the
reader as gate-client's generic "could not do it just now" — asked of gate-client in
`requests/gate-client--me-page--A8b-13.md`.
