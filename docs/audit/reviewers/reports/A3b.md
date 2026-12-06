# Reviewer A3b — closing report

*Handed back 2026-12-06 02:31:19 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A3b (globe, places, day, "on this day", journeys; rows 3.3, 3.4, 3.5, 3.6, 6.3) — complete at 02:31 UTC.

Files: /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A3b.jsonl (33), /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A3b.jsonl (5), /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A3b.jsonl (7), /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A3b.md.

Findings: critical 0, high 2, medium 13, low 18 (five of the low are ideas).

Most important:
1. A3b-01 (high) /day/1977-11-15 says "Śrīla Prabhupāda was in Vṛndāvana … He spoke once" — the day after his disappearance; 14 November says the same of a kīrtana recording.
2. A3b-03 (high) Guided journeys count the second file of a recording as a separate talk: 412 stops in 38 of 71 journeys.
3. A3b-02 (medium) Impossible dates are accepted: /day/1970-02-30 shows "2 March 1970" as empty, though that day has 3 letters.
4. A3b-12 (medium) Eleven day pages name one place and count the days of another place's stay.
5. A3b-05 (medium) Layout shift above 0.1 in 79 of 90 loads (0.25–1.34).

Matrix: 3.3 works; 3.4, 3.5, 3.6, 6.3 partly; none "not checkable". Counts match the index everywhere except where files are counted instead of recordings (A3b-13, A3b-20). All 71 journeys: 24,171 stops, none missing.

Please re-verify:
- A3b-01 by eye before it reaches the owner. I did not judge whether the two source recordings are rightly dated or labelled.
- Newest build (c2ee82182): only time-lens and link items were retried; four findings carry "still present". The journeys' second-file stops and "Next also marks as read" were not repeated there. Rows 3.3–3.6 and 6.3 are word-for-word unchanged through 1814c1f3c.
- A3b-06: tracker row 3.3 is out of date in the builders' favour.
- WebGL ran on the software renderer only; layout-shift figures were taken under load.
