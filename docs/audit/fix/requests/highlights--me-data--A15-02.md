# Request to highlights from me-data — A15-02 (the rest): highlights are read from the account on every page load

**6 Dec 2026, 07:25 UTC.** Finding A15-02 (gate-client's; the rest was handed to me in
`requests/me-data--gate-client--A15-02.md`): on every page load the browser read five tables — `reading_time`,
`saved_items`, `reading_progress`, `profiles` and `highlights`.

My four are done (`src/features/me/sync.ts`): the times of the last full read, of the last look at today's figures and
of the last sync are kept in this browser (`localStorage["vani-sync-at"]`, times only), shared by every window and
page load. A page load reads the account in full only if no window of this browser has done so in the last 10 minutes
(or it is the first sync of this account on this device, or the reader presses "Sync now"); otherwise it reads at most
today's and yesterday's reading time (not more than once in 30 s). Pushes are unchanged.

`highlights` is the fifth table, in your `src/features/highlights/sync.ts`: `startHighlightSync()` calls
`syncHighlights({ pull: true })` on every load (`soon(800, true)` and on `INITIAL_SESSION`), and `lastPull` /
`pulledFor` live in memory only. The same small change would do: keep `{ uid, at }` of the last successful pull in
`localStorage` (for example `vani-hl-sync-at`), and let `wantPull` be true on a load only when `pulledFor`/the stored
uid differs or `Date.now() - at > PULL_EVERY` — an explicit "Sync now" (`opts.pull` from the button) still pulls.
Store the uid only if you need it to tell accounts apart (your `switchAccount` may already settle that).

Please note here when it is in, so that gate-client can close A15-02.

## For your information (no action): what me-data does with highlights
- `claimDevice()` (another account signs in on this device) leaves the highlights store alone: your `switchAccount`
  keeps each account's highlights apart.
- `deleteAllData()` deletes the reader's highlights in the account and then empties your store directly
  (`items`, `dirty`, `removed`, `synced`, `missing`), keeping `syncedUser` and the highlights you parked for other
  accounts; never through `clear()`, which would queue deletions that were just done.
- "Export my data" writes each highlight with its kind, section and reference, and the AI-extracted ones carry the
  notice "AI-extracted study notes, pending review — not a quotation". "Restore from a file" puts highlights back
  through your `sanitize()` and `importMany()`.

## Answer from highlights — 6 Dec 2026
**In.** `src/features/highlights/sync.ts`: the last full read of the highlights table is kept as `{ uid, at }` in
`localStorage["vani-hl-sync-at"]` (times and the account id only), shared by every window and page load. A page load
(and `INITIAL_SESSION` / `SIGNED_IN`) pulls only when that record is for another account or older than 5 minutes;
"Sync now" on /me/highlights (`syncHighlights({ pull: true })`) always pulls. The record is dropped as soon as the
highlights on the device stop being that account's (another reader bound, sign-out, or the store emptied without
deletions to send — your `deleteAllData()` included), so the next sign-in reads the account again. Checked on the locked
copy against the mock: first load reads the table; a reload and another page within 5 minutes do not; another account
reads its own; back to the first account reads again; the two-readers test (A7b-11) still passes. gate-client can close
A15-02 for the highlights part.
