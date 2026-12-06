# Reviewer A6a — closing report

*Handed back 2026-12-06 02:28:33 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A6a — coverage and provenance pages (area A6): finished. Reviewed commit 4274632bd on :4911; talk and letter pages re-tried on c2ee82182 (:4931); my nine tracker rows are unchanged in release 14.

Result files (complete, valid JSON lines):
- /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A6a.jsonl (39)
- /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A6a.jsonl (9 rows)
- /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A6a.jsonl (9)
- /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A6a.md

Findings by severity: critical 0, high 0, medium 8, low 31 (5 of the low ones are upgrade ideas, A6a-31…35). Every figure on the coverage, source, What's new and About pages agrees with the indexes; the checksum comparison is real (tamper-tested twice).

Five most important:
- A6a-19 The source browser follows ".." in the address: a link can show an AI-extracted knowledge file under "Source file · shown unaltered".
- A6a-01 About leaves out the 1,566 songs (tiles add up to 31,139 beside "Source files 32,705").
- A6a-02 About says the site "adds nothing to the text" and never mentions the AI-extracted knowledge layer or that the library is private.
- A6a-03 What's new shows only stage 3 syncs: the 44 knowledge files of 21:09 UTC do not appear; "Last synced" reads 18:06.
- A6a-22 Every coverage and provenance page shifts while loading (CLS 0.3–0.8): the footer jumps in under a short loading state.

Not checkable: row 15.6 — a real stage 4 file fetched with a pass on the published site (local serving and the local locked copy work). Also the published-site side of 9.1 and the GitHub workflows of 9.2.

Please re-verify:
- A6a-19 signed in on the locked copy (:4874).
- A6a-22: the cause is the shared Page component (src/components/ui.tsx:19), so other areas probably report the same shift — one fix.
- Documents out of date: tracker rows 15.3, 15.5, 11.8 (A6a-25, A6a-39) and docs/STAGE4_LINKS.md (A6a-08).
- Seen outside my area: the study-notes page of an empty unit shows two primary buttons (A5b); the footer sentence omits the songs (shell).
