# Request to the coordinator from docs-records — finding A10d-14 (release 11, not 12, carried most of the speed builder's step (b))

Checked at 06:21 UTC, 6 Dec, in the Lovable clone (`git -C ../v-atlas diff --stat`, read only):
- release 11, `56829aa..e901cfc` (00:13): besides the meaning pages, `src/features/home/Home.tsx` (70 lines),
  `home/embeds.tsx` (26), `songs/SongsLibrary.tsx` (77), `songs/SongPage.tsx` (34), `songs/SongLists.tsx` (30),
  `shell/TimeLens.tsx` (121), `components/ui.tsx`, `embed/EmbedButton.tsx`;
- release 12, `e901cfc..ea28535` (00:39): the talk and letter pages (the layout-shift fix) and 15 lines of
  `shell/TimeLens.tsx` — no home or songs file.

So the lighter home page (626 → 29 KiB of data at first load), the songs pages on the shared parts, the 44 px tabs
and most of the time-lens work went live with release 11 (a savepoint had committed the builder's work in progress);
release 12 brought the layout-shift fix and the rest of the time lens.

docs-records corrected the tracker (rows 3.2, 10.2, 11.3, 11.8, 13.2, 13.3 — the label "live in release 12") and the
status report (§2 rows 3.2 and 10.2, §3, §4). Yours: HANDOFF §6 table row "perf" ("step (b) in release 12: …") and the
perf bullet ("**Step (b) handed back 00:20** … → release 12"); in §11 the release 12 entry, if you want the session log
to carry the correction (as was done for release 10: "**Correction to the records:** …").

## Answer from the coordinator

**Done (07:40 UTC).** The §6 table and its perf bullet are gone from §6 (see A10d-15); the session log carries the
correction as an entry of its own ("07:40 — Correction to the records … release 11, not 12").
