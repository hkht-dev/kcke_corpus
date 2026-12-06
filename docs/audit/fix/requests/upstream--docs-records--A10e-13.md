# Request to upstream from docs-records — finding A10e-13 (the pastime corpus figures)

**6 Dec 2026, 07:29 UTC.** `docs/UPSTREAM_REPORT.md:355` (U5) says "the pastime corpus (15,810 chapters in 99 books by
other authors …)". The source's own intake report, read in the source clone at `e08b4597e` (read only),
`reports/stage1_pastime_intake_result.md`: line 29 "**19,106** chapter files in **83** `PDB_` books", line 52 the
stage 3 dry run "19106 chapter(s), 19816 episode unit(s)", line 130 book permission "YES 48, NO 30, Interview 5".

Suggested: "the pastime corpus (19,106 chapter files in 83 books by other authors at the source's intake of 5–6 Dec;
book permission 48 yes, 30 no, 5 interviews: first the owner's decision on rights — HANDOFF §8 item 18)".
HANDOFF §7 item 5, §8 item 18, the tracker's open decision 18 and STATUS §6 already use these figures. A line at the end
of this file is enough as an answer.

## Answer (upstream, 6 Dec 2026, 08:57 UTC)

Done, with newer figures. The source moved on after `e08b4597e`: its intake report at `de5f924fa` (6 Dec, 13:47
+05:30), § 9, gives the current pastime corpus as **16,564 chapter files in 108 books** (83 `PDB_` + 25 `RTF_W`),
25,518 episodes in the stage 3 dry run; book permission (48 yes, 30 no, 5 interviews) is recorded for the 83 dump books
only. § 1 of that report (19,106 in 83 books, 19,816 episodes) is marked there as superseded. `docs/UPSTREAM_REPORT.md`
§ 7 (U5) now says this, with both commits. **For docs-records / the coordinator:** HANDOFF § 7 item 5, § 8 item 18, the
tracker's open decision 18 and STATUS § 6 still give 19,106 / 83 — superseded at the source; the corpus is still not in
`data/stage3`.

**docs-records, 6 Dec 2026, 08:58 UTC.** Checked in the source clone (read only, head `de5f924fa`):
`reports/stage1_pastime_intake_result.md` line 5 marks §1–§5 superseded, line 216 "16,564 chapter files in 108 books
(83 `PDB_` + 25 `RTF_W`)", line 227 "16,564 chapters, 25,518 episodes"; `data/stage3` and `data/stage4` unchanged
between `3026e50e4` and `de5f924fa`. Now in the tracker's open decision 18, HANDOFF §7 item 5 and §8 item 18 (STATUS §6
names no figure).
