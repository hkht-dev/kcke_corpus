# Reviewer A8b — closing report

*Handed back 2026-12-06 01:49:15 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A8b finished. 30 findings: 1 critical, 2 high, 7 medium, 20 low (5 of the low are ideas).

Five most important:
- A8b-01 (critical) The whole library (130,611 files) is readable by anyone on GitHub; confirmed with plain curl, 12 of 12 files byte-identical, the private repositories answer 404.
- A8b-02 (high) 378 public stage 4 files carry a helper's e-mail address (2 distinct); the raw viewer shows, copies and downloads it.
- A8b-06 (high) Readers are told "no analytics trackers", but the hosting's script posts page views, clicks and time: 2 POSTs per page load on release 13.
- A8b-04 (medium) No frame-ancestors / X-Frame-Options: sign-in and administrator approval pages can be framed.
- A8b-13 (medium) No account deletion or request withdrawal; addresses stay in an append-only audit trail.

Matrix: no row is wholly "not checkable". Parts not checkable: 12.6 behind the lock, 10.4/10.5 pre-render (not run), 16.5 token path against GitHub, 12.12 DNS.

Please re-verify or decide:
- Severity of A8b-02 (critical under §4?) and A8b-06.
- The preview picture (og:image on the hosting's storage host) is still unseen; that host is outside my network scope.
- Signed-in behaviour of the statistics script and the Google profile picture is inferred from code only.
- `S/shared/live/home.html:185` holds the hosting's statistics token in clear; do not quote it.
- Live checks ran on release 13 (deployment 1adc8bcd): 13 signed-out requests, one page load, 51 requests all same host.
- A Python recount was stopped at its time limit; ripgrep counts replaced it and agree.

Files:
- /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A8b.jsonl
- /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A8b.jsonl
- /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A8b.jsonl
- /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A8b.md
