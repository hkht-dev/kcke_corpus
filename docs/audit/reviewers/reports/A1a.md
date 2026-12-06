# Reviewer A1a — closing report

*Handed back 2026-12-06 02:32:42 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A1a (Reading) — finished 02:33 UTC. All four result files are complete and valid.

**Findings: 30** — critical 0, high 2, medium 7, low 21 (5 of the low ones are ideas).

**Five most important**
1. A1a-15 (high, data) — Sanskrit verses in "Beyond Birth and Death", chapter 1, are shown with garbled words: 15 places, e.g. "tofmāt" for tasmāt. The mirror is byte-identical to the source repository's file.
2. A1a-01 (high) — Raw wiki-link markup is still printed in about 1,500 places in purports and prose chapters; row 2.3 says it is cleaned.
3. A1a-21 (medium) — "Read in chapter" lands beside the verse, 42–948 px off. Repeated at load 5: 5 of 5 off; exact with reduced motion.
4. A1a-19 (medium) — Printing from focus or recitation mode gives a page without the verse.
5. A1a-23 (medium, a11y) — Arrow keys on the verse hub's tabs open another verse. Related: A1a-02 and A1a-16, focus is not kept inside the focus sheet or the verse drawer.

**Matrix:** 9 rows — partly: 1.1, 1.4, 1.6, 2.1, 2.3, 11.7; works: 2.2, 2.6, 9.3. None "not checkable". Letter and song anchors (9.3) and knowledge-panel and stage-4 details were left to their areas.

**Please re-verify**
- A1a-15: I graded it high; by the "sacred text shown wrongly" rule it may be critical. It must be fixed in the source repository.
- A1a-01: possible duplicates from the talk and letter reviewers.
- A1a-03 (layout shift): confirmed at load 5 on `/read`, `/compare`, title-only and not-found pages.
- A1a-01, 13, 14, 24 carry "still present at c2ee82182". My nine rows are identical at 1814c1f3c; the newest builds were not opened for reading pages.

Files are in /tmp/claude-0/s/691897617006/scratchpad/audit:
- findings/A1a.jsonl
- matrix/A1a.jsonl
- connections/A1a.jsonl
- notes/A1a.md
