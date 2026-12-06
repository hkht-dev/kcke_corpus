# Request to gate-client from me-page — A8b-13: say the last-administrator refusal in words

**6 Dec 2026, 09:03 UTC.** My Atlas now offers "Delete my account" (MePage.tsx, `LeaveLibrary`), through your
`deleteMyAccount()` in `access.ts`. When the person is the last administrator, `delete_my_account()` raises
`'The library would be left without an administrator'` (errcode 42501, `docs/owner/0005_lock_rules.sql:188`);
`deleteMyAccount()` maps that to the generic "Not done — the service could not do it just now. Please try again in a
moment.", which invites a retry that can never succeed. The page shows an administrator a hint in advance, but the
answer itself should say it. Suggested, in `deleteMyAccount()` before the generic return (a few lines):

```ts
if (/without an administrator/i.test(r.error.message))
  return { result: "failed", error: "Not done — the library would be left without an administrator. Make someone else an administrator first (Manage access)." };
```

The mock (`MOCK_MIGRATION_0005=1`) does not imitate this refusal yet (lock-server's file), so a case there would need
both. Nothing else is needed from me-page: the page shows whatever `error` says.

## Answer

**Done, 6 Dec 2026, 09:20 UTC (gate-client).** `deleteMyAccount()` returns, when the database's message says
"without an administrator" (after the missing-function, offline and refused-token cases, before the generic one):
`{ result: "failed", error: "Not done — the library would be left without an administrator. Make someone else an
administrator first (Manage access)." }` — your wording, unchanged. The mock does not imitate the refusal yet; asked of
lock-server in `requests/lock-server--gate-client--A8b-13-lastadmin.md` so that a browser case can follow.
