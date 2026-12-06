# Reviewer A2a — closing report

*Handed back 2026-12-06 02:32:59 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A2a (Talks and Q&A) — final. All four result files are complete and valid; no process of mine is running.

Files: /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A2a.jsonl (32 lines), /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A2a.jsonl (9), /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A2a.jsonl (3), /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A2a.md.

Findings: 27 — critical 0, high 3, medium 11, low 13 — plus 5 ideas. Every finding carries "recheck" against c2ee82182; A2a-10 is marked changed at 1814c1f3c (figure gone from the sign-in page).

Five most important:
- A2a-26 (high) Śrīla Prabhupāda's own words are shown as questions asked by devotees (about 30 Q&A cards).
- A2a-13 (high) 178 answers under "Śrīla Prabhupāda" contain another speaker's name and words (tracker says 19).
- A2a-01 (high) Back from a talk opened far down the Talks list returns near the top (0 of 4 right on the new build; new row 11.5 claims it works).
- A2a-29 (medium) A segment link (#S04) opened as a full page load lands on the stored reading position (9 of 9 on the new build).
- A2a-02 (medium) "In verse order" begins with the 2,217 talks on no verse.

Fixed or changed at c2ee82182: A2a-03 fixed (Talks list CLS 0.000); A2a-04 and A2a-05 partly (Q&A still 0.27–0.36 at 768 and 1440 px; a very short talk 0.129).

Matrix: 11.5 and 4.2 both "partly"; none uncheckable. Seven further lines are marked "PARTIAL LINE" (2.3, 9.3, 14.8, 15.5, 6.4, 3.2, 6.2: only the talk-page or Q&A part) — do not read them as verdicts on the whole row.

Please re-verify or decide:
- Severity of A2a-26 and A2a-13: they may count as critical under "attributed wrongly"; I rated them high because the words are exact and few cards are affected.
- A2a-01 and A2a-29: one independent run each (normal motion settings; A2a-29 needs a stored position and a cold cache).
- The brief's "3,854 talks" is the file count; the Talks page shows 3,705 recordings by design.

Not checked: screen readers, real touch devices, other browsers, signed-in states, the release 14 locked copy.
