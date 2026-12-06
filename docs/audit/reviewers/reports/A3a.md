# Reviewer A3a — closing report

*Handed back 2026-12-06 02:32:05 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A3a — master timeline and time lens (tracker rows 3.1, 3.2). All four result files are complete and parse:
/tmp/claude-0/s/691897617006/scratchpad/audit/findings/A3a.jsonl (34)
/tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A3a.jsonl (2)
/tmp/claude-0/s/691897617006/scratchpad/audit/connections/A3a.jsonl (2)
/tmp/claude-0/s/691897617006/scratchpad/audit/notes/A3a.md

Findings: 34 — 0 critical, 0 high, 11 medium, 18 low, 5 ideas. Every one carries "recheck" for c2ee82182: 33 still present, A3a-08 (panel scrolls into empty space) fixed. Release 14 (1814c1f3c) does not touch this area; rows 3.1 and 3.2 are unchanged there.

Five most important:
1. A3a-29 — On a touch screen a vertical swipe that starts on the timeline chart does not scroll the page (phone and tablet).
2. A3a-30 — A click or tap on the overview strip throws the timeline to a single, usually empty, day; Back does not bring the view back.
3. A3a-05 — "Limit the whole site": eleven places (search, search by meaning, home "On this day", /knowledge/time, journeys, Explore pages) ignore the lens without saying so.
4. A3a-01 — "Move time lens here" with all years in view stores a 1947–1977 lens that hides undated letters and all verse/book knowledge items.
5. A3a-02 — A lens set to exact days is shown wrongly by the panel, and Apply widens it to whole months.
Also A3a-04: the tracker says a year click in the home/Explore charts sets the lens; it only opens /timeline?year=.

Matrix: 3.1 partly, 3.2 partly; no row uncheckable.

To re-verify: A3a-09/29/30 rest on synthetic touch in headless Chromium (two input methods agree) — one try on a real phone. A3a-32 contrast figures are approximate. A3a-28 belongs to A4, A3a-20 to A9; A3a-34 (catalogues hide items of partly dated talks under a lens) touches A5b. Not checked: globe arcs under a lens (A3b). "Time lens defects #1 and #3" are enumerated in no document; my reading is in the notes.
