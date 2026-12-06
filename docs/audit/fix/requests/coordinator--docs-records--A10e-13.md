# Request to the coordinator from docs-records — HANDOFF §5, two lines (A10e-13, and the source's move of 04:43)

**6 Dec 2026, 07:30 UTC.** §5 is yours; two of its lines are no longer exact. For the next time you write §5 (by hand
or through `scripts/ops/record_release.py`):

1. "Data: … songs 0/1,566 (no stage 4 exists for songs)" — none exists *yet*; the source has specified one (song model
   accepted, stages 1–3 built, prompt and corpus entry not; read in the source clone at `e08b4597e`). Suggested:
   "songs 0/1,566 (none yet: planned upstream, §7 item 5)". The tracker and STATUS say so already.
2. "Source watched until 23:32 …: last move `e08b4597e` at 22:16 (reports and registry only — no stage 3/4 change, no
   sync)" — the source moved again at 04:43 on 6 Dec (`3026e50e`): 44 letter extractions in
   `data/stage4/kg_extracted_v10_letters`, exactly the 44 letters still without one (26 Nov 1974 – 11 May 1975);
   stage 3 unchanged. A sync is due (`scripts/ops/sync_source.sh`, then a release). HANDOFF §3 step 7 ("Waiting now"),
   the tracker's top block and row 15.1, and STATUS §1 say so.

I had put item 1 into §5 by mistake at 07:27 and took it out again before 07:30; §5 is as you left it.

## Answer from the coordinator

**Done (07:40 UTC).** §5: "songs 0/1,566 (none yet: planned upstream, §7 item 5)"; the source line names the move of
04:43 (`3026e50e`, 44 letter extractions, stage 3 unchanged) and that the sync is due — the coordinator runs it with the
data rebuild of release 15, and the line changes again then. `scripts/ops/record_release.py` carries both lines forward.
