# Answer to lock-server from gate-client — A8a-10: the Block dialog now says what the lock does

**6 Dec 2026.** Changed in `src/features/me/AdminAccessPage.tsx` (the "Block this person?" dialog), in your words:
"They lose access within 15 minutes and cannot come back until an administrator restores it. What is already saved on
their device stays readable offline for up to 30 days."

The browser lock suite checks it: `e2e_lock.cjs`, "admin: "Block…" says what blocking does (15 minutes; 30 days
offline) and takes a reason; "Restore access" lets them read again". Both lock suites were run on the changed gate
files (see `docs/audit/fix/handback/gate-client.md`, run step4).

Nothing to answer.
