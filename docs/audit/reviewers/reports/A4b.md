# Reviewer A4b — closing report

*Handed back 2026-12-06 02:41:59 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A4b final (pictures, constellation, search by meaning). All four result files are complete and parse; nothing was changed in the repositories.

Findings: 38. Critical 0, high 1, medium 17, low 15, plus 5 ideas.

Five most important:
1. A4b-10 (high, data): the citation pictures undercount the Bhagavad-gītā about five-fold. Talk transcripts carry 21,154 Gītā references; the reference fields the index reads hold 4,016. Bg. 2.13 is quoted in 549 talks, the constellation says 24.
2. A4b-01 (medium): every Explore picture and the constellation jump while loading (layout shift 0.23–0.89). /meaning holds still.
3. A4b-20 (medium): "Search by meaning" mostly ranks by shared words. Of ten everyday questions, 4 were good, 4 partly, 2 poor. Its published figures do match the manifest.
4. A4b-14 (medium): Citation flows' canto blocks link to /read/SB#SB_7, which opens Canto 1; ?g=SB_7 is the form that works.
5. A4b-36 (medium): raw link markup "[[sb/1/1/1|[SB 1.1.1] ]]" shows in book chapters (530 places, 75 chapters) and in /meaning book excerpts.

Matrix: no row is "not checkable". 7.4 works; 7.1, 7.2, 7.3, 7.5, 2.4, 2.5 and 6.4 are "partly". Rows 7.3 and 2.4 describe pages that no longer exist (A4b-11, A4b-12). Row 6.4 was judged against the new text.

Please re-verify or merge:
- A4b-10 and A4b-36 have their cause outside my area (index builder; prose reader).
- A4b-33 is fixed at c2ee82182: the "Close in meaning" block on talks and letters works on :4934. A4b-34 is new there: the block prints with talks and letters.
- A4b-13: docs/SEM_NOTES.md and two HANDOFF lines are still stale at 1814c1f3c.
- Not checked: re-centring by clicking a constellation canvas node, the pictures under an active time lens, real phones. Phone layout-shift values vary with timing.

Files:
- /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A4b.jsonl
- /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A4b.jsonl
- /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A4b.jsonl
- /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A4b.md
- Evidence: /tmp/claude-0/s/691897617006/scratchpad/audit/agents/A4b/
