# Reviewer A5a — closing report

*Handed back 2026-12-06 01:54:23 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A5a (knowledge layer, part 1) — done. Files: /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A5a.jsonl, /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A5a.jsonl, /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A5a.jsonl, /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A5a.md.

**Findings: 34** — 1 critical, 2 high, 19 medium, 12 low (5 are ideas). Ten carry `recheck`; all are still present at c2ee82182.

**Five most important**
1. A5a-34 (critical, outside my area): 13 chapters of Śrīmad-Bhāgavatam and Śrī Caitanya-caritāmṛta (1,008 verses) are shown under a chapter title that is not the book's own. Example: SB 5.18 as "The Śrī Śuka and Other Cultural Paraphernalia of the Different Islands". The error is in the stage 3 source data.
2. A5a-01 (high): the AI-written description on a concept page is set in the purport reading style, unlabelled, above the notice.
3. A5a-05 (high): 43,089 concept chips (14.6 %) on reading and unit pages open "Concept not found … merged".
4. A5a-09 (medium): about a quarter of concepts are second entries of the same name (Kṛṣṇa ×7); with A5a-08, search + Enter opens the smallest one.
5. A5a-12 (medium): "Review status" is announced as "What a person has checked", but no human-review data exists.

**Matrix rows not checkable:** none. Rows 11.2, 14.2, 14.3, 14.4 and 14.9-a are "partly"; 14.7 "works".

**Please re-verify**
- A5a-34: severity (verses and purports are intact, only the headings are wrong) and scope. Only four Caitanya-caritāmṛta titles could be caught mechanically; all 62 need reading against the printed contents.
- A5a-01/02/03: I rated these high, not critical, under rule 7, because there are no quotation marks and the notice is present.
- A5a-17/18: phone gestures were synthesised in Chromium only.
- Your §10 note named tracker row 5.3, which is not mine; I applied it to row 11.2.
