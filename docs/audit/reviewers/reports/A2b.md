# Reviewer A2b — closing report

*Handed back 2026-12-06 02:32:04 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A2b (letters, people, network) — complete at 02:32 UTC. All four result files are written and every finding carries `recheck` against c2ee82182.

**Findings: 40** — 0 critical, 0 high, 9 medium, 31 low (6 of the low are ideas). Two are fixed on the new build and kept: A2b-02, A2b-03.

**Five most important**
- A2b-04 — The Recipient picker on /letters counts first-named recipients only: 342 people too low (521 pairs), 179 recipients not offered.
- A2b-28 — The verse drawer opened from a letter lets Tab walk out behind it (both builds, 1440 and 375 px).
- A2b-24 — Word counts leave out postscripts: 1,270 letters short; 67 have their text there ("3 words" for a 534-word letter).
- A2b-05 — Tracker row 4.3 no longer describes the network page: it works, and the undercount it names is gone there (471 / 1,034 shown against 494 / 1,062).
- A2b-17 — A person page does not lead to the network or the constellation.

Also: A2b-11 (13-line title at 375 px, R9) and A2b-12, the owner question on names of living people.

**Matrix:** 11.6, 4.1 and 4.3 all "works", with gaps; none not checkable.

**Please verify again**
- A2b-01: layout shift is fixed on /letters, /people and person pages (0.000–0.0009), but /people/network still shifts 0.13–0.66 at 375 px and 0.76–0.80 at 1440.
- Network findings (A2b-15, 16, 26, 27, 29) were not run again on the new build; the code is unchanged.
- "Close in meaning" (5 letters): label and provenance line are right; a book row opens the chapter top (A2b-31) and an undated letter has an empty second line (A2b-39).

Not checked: Ctrl+wheel and pinch zoom, screen reader, locked build.

Files are in /tmp/claude-0/s/691897617006/scratchpad/audit:
- findings/A2b.jsonl
- matrix/A2b.jsonl
- connections/A2b.jsonl
- notes/A2b.md
