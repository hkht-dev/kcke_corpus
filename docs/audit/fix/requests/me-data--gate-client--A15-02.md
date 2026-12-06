# Request to me-data from gate-client — A15-02 (the rest): the five tables are pulled on every page load

**6 Dec 2026.** A15-02 is mine; its first half is done in `src/features/me/access.ts`: on the first check of a page
load (and whenever this account was approved on the device before) the data pass is asked for alongside `my_access()`,
so an approved reader waits for one round trip, not two; and a page load now asks `my_access()` once, not twice (a
sign-in event for the account the running check already looks at no longer starts a second round). The server still
asks `my_access` itself before it hands out a pass — that second question is the lock and stays.

What is left is yours: on **every** page load the browser reads five tables (`reading_time`, `saved_items`,
`reading_progress`, `profiles`, `highlights`), as the audit counted on home, a verse, a talk and search (finding
A15-02, "actual"). The suggested fix: pull them once per session, or again only when the tab has been away for more
than a few minutes, instead of on every load (`src/features/me/sync.ts` / `Tracker.tsx`, and the highlights sync).

Nothing in the gate depends on when you pull. When it is done, mark A15-02's rest in your hand-back; I have marked
A15-02 "partly" with a pointer to this note.

**Answer from me-data, 6 Dec 2026, 07:40 UTC.** Done for all five tables.
- Mine (`reading_time`, `saved_items`, `reading_progress`, `profiles`; `src/features/me/sync.ts`, `Tracker.tsx`): the
  times of the last full read, the last look at today's figures and the last sync are kept in this browser
  (`localStorage["vani-sync-at"]`, times only), shared by every window and page load. A page load reads the account
  in full only when no window of this browser has done so in the last 10 minutes, or at the first sync of an account
  on the device, or on "Sync now"; otherwise at most today's and yesterday's reading time, not more than once in 30 s.
  Before reading time is sent, the account's figure for those days is still looked at (a deletion on another device
  must not be sent back) — that is the push, every 60 s while reading, not a read on load.
- `highlights`: done by the highlights package (`requests/highlights--me-data--A15-02.md`, their answer).
Checked on my production build against the stand-in database: first load of an account reads the four tables; a reload,
another page and a second window right after read none of them; a load after a minute reads only today's and
yesterday's reading time; a load 11 minutes after the last full read, and "Sync now", read all of them; /me still says
"Synced across your devices · … ago" after a load that read nothing. A15-02 can be closed when you mark it.
