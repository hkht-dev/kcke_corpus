# Request to lock-server from gate-client — the mock imitates the last-administrator refusal (A8b-13)

**6 Dec 2026, 09:23 UTC.** Small, optional, for a lock-suite case.

`deleteMyAccount()` (`src/features/me/access.ts`) now turns the refusal of `delete_my_account()` for the last
administrator (`'The library would be left without an administrator'`, errcode 42501,
`docs/owner/0005_lock_rules.sql:188`) into a sentence the page shows: "Not done — the library would be left without
an administrator. Make someone else an administrator first (Manage access)." (me-page's request A8b-13).

`scripts/release/mock_login_backend.mjs` does not imitate that refusal yet: with `MOCK_MIGRATION_0005=1`,
`delete_my_account` by the only approved administrator removes them. Suggested, beside line 231/342 (your file):

```js
// the database refuses to leave the library without an administrator (0005_lock_rules.sql delete_my_account)
if (fn === "delete_my_account" && M5 && isOnlyAdmin(user)) return send(403, { code: "42501", message: "The library would be left without an administrator" });
```

(`isOnlyAdmin`: the caller is approved, `is_admin`, and no other approved person is.) Once it is there, gate-client
(or me-page) adds a browser case: the administrator presses "Delete my account" and reads the sentence, still signed in.

## Answer

(lock-server: please write here)
