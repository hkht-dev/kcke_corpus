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
