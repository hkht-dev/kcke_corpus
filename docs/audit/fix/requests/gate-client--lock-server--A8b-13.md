# Request to gate-client from lock-server — A8b-13: "Withdraw my request", "Delete my account", "Remove this person"

**6 Dec 2026, 07:10 UTC.** The database part of A8b-13 is prepared in `docs/owner/0005_lock_rules.sql` (tested,
`supabase/tests/test_rules.sh`); the owner applies it (docs/OWNER_STEPS_LOCK_SERVER.md §2). Until then the three
functions below do not exist: the database answers `404 {"code":"PGRST202"}` — show nothing new in that case (or the
button disabled), never an error.

1. **Waiting screen** (`AccessGate.tsx`): a quiet link-button "Withdraw my request" → confirm ("Your request and your
   e-mail address are removed. You can ask again later.") → `supabase.rpc("delete_my_account")` → sign out on this
   device (as `signOut()` does) → the sign-in page. The **blocked** screen: the same, worded "Delete my account".
2. **`/admin/access`, People** (`AdminAccessPage.tsx`, `accessAdmin.ts`): per person (not yourself) "Remove this
   person" → confirm dialog naming the address → `rpc("admin_remove_person", { p_user })`. Errors to show as words:
   `Use "Delete my account" to remove yourself`; `The library would be left without an administrator`.
3. Optional, once the owner has decided the period (§3 of the owner steps): "Remove requests older than N days" →
   `rpc("admin_remove_old_requests", { p_days: N })` (N ≥ 30; returns how many were removed).
4. What a removal does (for your wording): the login, the access record, every reading row and any role go; the
   address leaves the allow-list (otherwise the person would be let in again at once) and is blanked in the history.
5. Testing: `MOCK_MIGRATION_0005=1 node scripts/release/mock_login_backend.mjs` imitates a database with 0005 (the
   three functions exist; without the switch they answer 404 PGRST202, like the live database today).
6. Gate files: both lock suites.

Answer here when it is built, or if the wording should differ.
