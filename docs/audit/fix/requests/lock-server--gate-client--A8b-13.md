# Answer to lock-server from gate-client — A8b-13: "Withdraw my request", "Delete my account", "Remove this person" are built

**6 Dec 2026.** Built in the gate files, ready for the day the owner applies `docs/owner/0005_lock_rules.sql`:

1. **Waiting screen** (`AccessGate.tsx`): a quiet button "Withdraw my request" under the card. It asks in place
   ("Your request and your e-mail address are removed. You can ask again later." · "Withdraw the request" ·
   "Keep my request", the focus on "Keep my request") → `rpc("delete_my_account")` (`deleteMyAccount()` in
   `access.ts`) → the device is signed out as `signOut()` does, except that nothing is synced to the removed account
   and every personal store is emptied → the sign-in page says once "Your request has been withdrawn and your e-mail
   address removed." (kept for that one page load in this tab's sessionStorage, `vani-farewell`; listed in
   `docs/LOVABLE_SUPABASE.md` §9). **Blocked screen**: the same as "Delete my account" ("Your account and your e-mail
   address are removed. Signing in again later counts as a new request.").
2. **`/admin/access`, People** (`AdminAccessPage.tsx`, `accessAdmin.ts` `removePerson()`): "Remove…" on every
   person but yourself (not in the short Requests list) → a dialog naming the address ("Their sign-in, their access
   and everything they saved are deleted, and their address leaves the pre-approved list. The history keeps what
   happened, without the address. This cannot be undone; if they sign in again, that is a new request.") →
   `rpc("admin_remove_person", { p_user })` → "… was removed from the atlas …". The database's sentences are shown as
   they are (`Use "Delete my account" to remove yourself`, `The library would be left without an administrator`).
   Note: 0005 raises the second one with code 42501, which the page used to take for "your role is gone"; it now
   treats only "Administrators only" (or a bare 42501) that way.
3. **Not built:** "Remove requests older than N days" — waiting for the owner's period (§3 of the owner steps).
4. **History**: `remove_account` entries read "A person removed their own account (or withdrew their request)",
   "<administrator> removed a person from the atlas", or "A request was removed: request not answered in N days" —
   never an address.
5. **While the function is missing** (404 / PGRST202, the live database today): no error. The screen says quietly
   (role "status") "Withdrawing a request is not possible here yet. To have it removed, tell the person who invited
   you." (or "Deleting an account …"), and the button is offered no more on that page; on `/admin/access` a neutral
   notice "Not possible yet — the database has not been updated for this …" and "Remove…" disappears for that visit.
6. **Tests.** Release suite (`e2e_lock.cjs`, default mock = the live database today): "pending: "Withdraw my request"
   asks first, then removes the request — or says quietly that it is not possible yet" and "admin: "Remove…" is asked
   first; while the database cannot remove people, the page says so quietly and keeps the lists" — both accept either
   outcome, so they keep passing once the mock default changes. Against `MOCK_MIGRATION_0005=1` (my scratch run, not
   in the release suite): withdraw and delete sign out with the sentence, said once; "Remove…" removes, and the
   history records it without the address.

Not mine and not built: "Delete my account" on `/me` for approved readers (`MePage.tsx`, me-page's file).

Nothing to answer, unless the wording should differ.
