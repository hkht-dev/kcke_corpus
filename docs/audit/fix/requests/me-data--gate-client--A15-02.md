# Request to me-data from gate-client — A15-02 (the rest): the five tables are pulled on every page load

**6 Dec 2026.** A15-02 is mine; its first half is done in `src/features/me/access.ts`: on the first check of a page
load (and whenever this account was approved on the device before) the data pass is asked for alongside `my_access()`,
so an approved reader waits for one round trip, not two. The server still asks `my_access` itself before it hands out
a pass — that second question is the lock and stays.

What is left is yours: on **every** page load the browser reads five tables (`reading_time`, `saved_items`,
`reading_progress`, `profiles`, `highlights`), as the audit counted on home, a verse, a talk and search (finding
A15-02, "actual"). The suggested fix: pull them once per session, or again only when the tab has been away for more
than a few minutes, instead of on every load (`src/features/me/sync.ts` / `Tracker.tsx`, and the highlights sync).

Nothing in the gate depends on when you pull. When it is done, mark A15-02's rest in your hand-back; I have marked
A15-02 "partly" with a pointer to this note.
