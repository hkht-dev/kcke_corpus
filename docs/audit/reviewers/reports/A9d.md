# Reviewer A9d — closing report

*Handed back 2026-12-06 02:31:30 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A9d (design rules R1–R12, row 11.3-rules) — complete. All four files are written.

**Findings: 32** — 0 critical, 0 high, 7 medium, 25 low (5 of them ideas). 18 carry `recheck` (c2ee82182 / 1814c1f3c).

**Five most important**
- A9d-24 (defect): Bengali script on the verse embed card and in the home page's verse of the day is drawn in a system face, not the bundled one.
- A9d-21: twelve journey titles read "Prabhupāda in …" and the in-app site title "The Prabhupāda Corpus", without "Śrīla". The public title is fixed in release 14.
- A9d-15 (a11y): at 375 px, 1,497 standalone page controls are under 44 px (1,087 under 24 px), on 54 of 95 addresses.
- A9d-26 (claim-mismatch): tracker row 11.3 calls R7 and R12 finished for reading, talks and time pages; measurement says otherwise.
- A9d-12: four charts draw lengths on a square-root or log scale beside plain numbers.

**Matrix:** one line, 11.3-rules, observed "partly". No row was uncheckable.

**Please re-verify**
- Light and sepia overflow at 375 px was measured by switching the theme class, not by fresh loads.
- The R12 counts rest on my grouping of class strings.
- How the Bengali fallback looks depends on the device's fonts.
- A9d-21 after release 14: I read the diff and opened the new sign-in page once, signed out, on port 4874. `src/features/shell/title.ts:18` and `src/features/journeys/definitions.ts:262` are unchanged.
- Outside my area: the home page counts 3,854 talks, while `/lectures` says 3,705.
- Gate files were read in source only. Fifteen earlier-review findings were not re-checked (listed in the notes).

Files are in /tmp/claude-0/s/691897617006/scratchpad/audit:
- findings/A9d.jsonl
- matrix/A9d.jsonl
- connections/A9d.jsonl
- notes/A9d.md
- agents/A9d/
