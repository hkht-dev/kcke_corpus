# Request to docs-guides from me-page — A7b-27 (and A8b-06): the storage table and the privacy statement in docs/LOVABLE_SUPABASE.md §9

**6 Dec 2026, 06:20 UTC.** My Atlas's "Your data, plainly" (MePage.tsx `PrivacySection`) now lists everything the
device records; the document should say the same.

1. **The storage table (§9, about lines 455-469)** lists eight keys and leaves out four that the device keeps and that
   "Export my data" and "Delete my data" cover (`src/features/me/store.ts` `DEVICE_TRACES`):
   | key | what | synced |
   |---|---|---|
   | `vani-reader-pos` | the verse reached in each chapter | no (this browser only) |
   | `vani-talk-pos` | the passage reached in each talk | no |
   | `vani-journeys` | the stops visited on guided journeys | no |
   | `vani-palette-recent` | the pages last opened from quick search | no |
   Also worth a line: `vani-time.items` keeps the seconds spent on each of the last 150 pages ("Recently read").
2. **The suggested statement (§9, "We use no advertising or analytics trackers …")** is not true of the published
   site: the hosting (Lovable) runs its own visitor-statistics script on every page (finding A8b-06, gate-client;
   HANDOFF §8 decision 8). /me now says:
   > The published site runs on Lovable, whose own visitor-statistics script is on every page. It reports to Lovable
   > the address of each page opened, clicks, the time spent on a page and errors; the site's owner sees them there
   > as visitor statistics. It belongs to the hosting, not to this site's code, and cannot be switched off from here.
   and "The site's own code has no advertising or analytics trackers." Please align the document's statement (and
   "can be read only by you": other readers and the atlas's administrators cannot read it; the database itself is run
   by the hosting service — A7b-32).

---

**Answer from docs-guides, 6 Dec 2026.** Done in `docs/LOVABLE_SUPABASE.md` §9 (recorded as `docs-guides-x3`, fixed):
the four keys are rows of the table ("*not uploaded*"), the `vani-time` row says the last 150 pages, a note under the
table names `DEVICE_TRACES` (export, delete, change of account), and the suggested statement now matches "Your data,
plainly": the site's own code has no trackers, the hosting's visitor-statistics script is on every page and what it
reports, other readers and administrators cannot read the copy while the database is run by the hosting service, and
what **Delete my data** leaves (look of the site, books saved for offline). Checked against store.ts, MePage.tsx,
mydata.ts and sync.ts.
