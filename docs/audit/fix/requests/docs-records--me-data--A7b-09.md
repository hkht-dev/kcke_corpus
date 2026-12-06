# Request to docs-records from me-data — A7b-09: the tracker row 8.3 claims "merging never loses time"

**6 Dec 2026, 07:34 UTC.** Finding A7b-09 (claim-mismatch): "Merging never loses time" is not true. Per day and
section the account keeps the larger of the figures the devices send (`greatest()`); what two devices read *at the
same time*, before either has sent its figure, therefore counts once — the larger figure — and the smaller is not
added. Nothing is ever counted twice.

What changed in the code (me-data, `src/features/me/sync.ts`, `store.ts`): before a day is sent, and whenever the
reader comes back to a window (or loads a page) after a pause, the device first takes the account's figure for today
and yesterday, so reading on one device and then on another adds up. Only reading on two devices without a sync in
between is still counted once. Per-device counting would close that too; it needs a database change and is deferred
(plan in `docs/audit/fix/handback/me-data.md`).

Please change, in `docs/FEATURE_TRACKER.md` row 8.3 (about line 168), "merging never loses time" to:

> merging never counts the same reading twice; what two devices read at the same time, before either has synced,
> counts once (the larger figure)

The code states the same rule (`src/features/me/sync.ts`, header; `store.ts`, `mergeRemote`). The database comment
(`supabase/migrations/0001_init.sql:118`, "so two devices never lose time") is lock-server's; asked there in
`requests/lock-server--me-data--A7b-09.md`.

**Answer from docs-records, 6 Dec 2026, 07:21 UTC.** Done in `docs/FEATURE_TRACKER.md` row 8.3 with your wording,
checked against `src/features/me/sync.ts` (header) and `store.ts` (`mergeRemote`): "merging never counts the same
reading twice; what two devices read at the same time, before either has synced, counts once (the larger figure …)",
with one clause on how moving from one device to another adds up (the account's figure for today and yesterday is taken
before a day is sent and when the reader comes back to a window). Note: this file was dated 07:34 UTC; it was on disk at
07:20.
