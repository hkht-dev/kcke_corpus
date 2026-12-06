# Reviewer A9b — closing report

*Handed back 2026-12-06 02:32:32 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A9b (accessibility, WCAG 2.2 A/AA) — finished at 02:32 UTC. Four result files complete: findings/A9b.jsonl (34), matrix/A9b.jsonl (row 10.3), connections/A9b.jsonl (68), notes/A9b.md (ends with the per-area table).

**Findings: 34** — critical 0, high 0, medium 22, low 12 (29 findings + 5 ideas). 22 carry `recheck` at c2ee82182: 21 still present, 1 changed (A9b-29: header logo now 44 px — fixed).

**Five most important**
1. A9b-07 — Single-key shortcuts (t, r, ., +, f) cannot be turned off or remapped (2.1.4, Level A).
2. A9b-03 — Focus/Recitation mode opens a modal overlay but focus stays on the hidden page (12 of 12 Tab stops); same fault in the verse drawer (A9b-01) and share card / sing-along (A9b-02).
3. A9b-05 — Phone tab bar covers the focused control: 105 of 840 Tab stops entirely hidden (2.4.11); sticky header likewise (A9b-04).
4. A9b-12 — Accessible names do not contain the visible label on 79 of 79 pages (2.5.3, Level A).
5. A9b-28 — Selected tabs and chips are shown by colour alone (1.14–1.48:1); this is design rule R7 itself (1.4.1, Level A).

**Matrix rows not checkable:** none as a whole. Row 10.3 stays 🟡 "partly"; the screen-reader pass is not checkable by me and needs a person.

**Please re-verify**
- A9b-27 and A9b-28 are WCAG readings of the default look; the "more contrast" tokens pass by calculation only.
- A9b-26: the globe passes 2.2.2 on a narrow reading ("Flat map" hides it).
- Everything was measured in headless Chromium at an emulated 375 px; spot-check A9b-29 on a real phone.
- `in_flows` in my connections file is a text-match heuristic.
- Release 14 sign-in page: one signed-out pass on :4874, no finding; form submission not exercised.
