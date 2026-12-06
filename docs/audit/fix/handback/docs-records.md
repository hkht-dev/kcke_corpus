# Hand-back — package `docs-records` (running record, kept current while the work goes on)

Owner of: `HANDOFF.md` (not §5, §6, §11 — the coordinator's), `CLAUDE.md` (facts only, no rule loosened), `README.md`,
`docs/FEATURE_TRACKER.md`, `docs/STATUS_REPORT.md`. The coordinator writes these files too: small exact Edits only,
each re-read just before. Every correction is checked against the code or the data, not against another document.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/docs-records`. Port 5374: a production build of the tree of
06:00 served there for browser checks (one browser at a time).

## State (06:55 UTC)
- 41 findings (12 medium, 27 low, 2 ideas) + 3 requests addressed to this package (docs-guides A10d-19, docs-guides
  A4b-13, release-ops "handoff").
- The places `scripts/ops/record_release.py` rewrites are checked after every batch of edits (all still match once).

## Done (marked)
- A10d-20 (README run-locally order, guide tables; HANDOFF §10 SEM_NOTES), A10d-19 for docs-guides (README "Refresh the
  data" names `scripts/ops/sync_source.sh`).
- A1a-13, A1b-13 (rows 1.1, 1.2, 5.2), A2a-17, A2a-28 (row 4.2), A2b-05 (row 4.3, HANDOFF §7.7), A3a-14, A3a-04,
  A2b-06 (rows 3.1, 3.2, 4.1), A3b-06 (rows 3.3, 3.4, 6.3).

## Done, not yet marked (marked as the remaining rows land)
- HANDOFF §2 (branches, sizes, `sem/`), §3 step 1 (branch set-up for a cloud session, tried on a single-branch clone;
  shallow clone), §7 items 2, 5, 7 (A10d-08, A10c-16, A10d-15, A10e-13, A2a-19, A4b-13 HANDOFF part).
- Tracker top block (A10d-02), rows 1.3, 1.7, 2.4 (A4a-16, A4a-17, A10a-07).

## Requests written
- `release-ops--docs-records--A10d-08.md` (LOVABLE_BRANCH guard in release.sh), `release-ops--docs-records--A10d-13.md`
  (savepoint: pull --rebase on a rejected push), `docs-guides--docs-records--A10d-13.md` (DATA_PIPELINE.md:166–167),
  `coordinator--docs-records--A10d-15.md` (HANDOFF §6 old wave notes, incl. A4b-13 item 2),
  `coordinator--docs-records--A10d-14.md` (release 11 vs 12 credit in §6/§11).

## In progress
- `docs/FEATURE_TRACKER.md`: rows 7.3 onwards (7.3, 8.1, 9.2, 10.2, 10.5, 11.x, 12.x, 13.x, 14.x, 15.x, 16.6, 17.x).

## Left
- `docs/STATUS_REPORT.md` (A10d-16, A10d-06, A10a-04, A10d-28 table, rows named above), A8b-16 (needs-owner),
  A10d-29 (deferred + row 17.8), release-ops request items that are in the code by then.
