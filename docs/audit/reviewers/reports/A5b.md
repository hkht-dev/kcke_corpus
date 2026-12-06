# Reviewer A5b — closing report

*Handed back 2026-12-06 02:46:16 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A5b — knowledge layer, part 2 (rows 14.5, 14.6, 14.8, 14.10, 14.11, 14.9-b). The four result files are complete:
/tmp/claude-0/s/691897617006/scratchpad/audit/findings/A5b.jsonl
/tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A5b.jsonl
/tmp/claude-0/s/691897617006/scratchpad/audit/connections/A5b.jsonl
/tmp/claude-0/s/691897617006/scratchpad/audit/notes/A5b.md

Findings: 35 — critical 0, high 1, medium 13, low 21 (five are ideas, A5b-31 to A5b-35). Eleven carry a re-check mark, all "still present at c2ee82182".

Five most important:
- A5b-01 (high): quotation marks inside the AI-written catalogue text often enclose words that are not in the source (4,310 spans, about one in five).
- A5b-22 (medium): Question atlas — Back from "Read the exchange in the talk" returns the list about 4,500 px away.
- A5b-16 (medium): catalogues — Back from a source lands several screens from the entry.
- A5b-07 (medium): half of the atlas questions are not in the transcript's wording; the cards do not say which.
- A5b-02 (medium): two different totals for one catalogue on one screen (21,010 and 20,884).

Matrix: 14.5, 14.6, 14.8 and 14.10 partly; 14.11 and 14.9-b works. No row is "not checkable".

Notice: present on every screen of the area; no blockquote and no added quotation marks. Weak points: A5b-01, A5b-27 (AI text in the look of quoted passages), A5b-24 (closed panel bar and badge show no visible "AI-extracted").

To re-verify:
- A5b-01 was counted by script; a devotee should read a sample.
- A5b-16 and A5b-22: by hand in an ordinary browser.
- A5b-23 (row 14.8 says "no-print", but talk and letter pages print the panel): in a print preview.

Three early results were faults of my own scripts and were withdrawn (notes, section a). Not checked: atlas and Themes at 768 px and in every theme, Safari, Firefox, screen readers, the live site.
