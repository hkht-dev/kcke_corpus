# Reviewer A9a — closing report

*Handed back 2026-12-06 02:36:39 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A9a (shell, home page, error pages, offline) — finished 02:37 UTC.

**Findings: 37** — critical 0, high 1, medium 8, low 28 (5 are ideas; 20 carry "recheck"; A9a-36 is fixed at c2ee82182).

**Five most important**
1. A9a-01 (high) — A new page does not start at the top when the reader comes from a scrolled page. Newest build: Talks tab cured; menu → Letters wrong in 5 of 5 trials, People 1 of 3. With "reduce motion" on: 3 of 3 correct, so the smooth-scroll reset is the cause.
2. A9a-19 — Offline, the knowledge layer, search and unopened texts fail with wrong words ("being prepared", "not in the corpus", a builder's note); nothing says "offline".
3. A9a-17 — Offline, a page whose code is not on the device shows "The site was updated … Reload"; Reload leads back to it.
4. A9a-15 — 46 of 58 error cards have no "Try again"; a verse whose file fails to load is called "Verse not found".
5. A9a-12 — Unknown ids are answered in six ways, ten with a raw "404 /corpus/…json" line.

**Matrix:** 11.3-shell, 10.1, 11.8-home, 1.6-display — all "partly"; none wholly uncheckable. Not checked: installing, real phone, Safari/Firefox, worker on Lovable hosting or with the lock, a real update.

**Please re-verify**
- A9a-27 (blank page offline after one visit) on real hosting; my server sends no-store.
- A9a-24: after release 14 the public manifest still has categories and a "Scriptures" shortcut.
- The link-preview picture the hosting adds to the published head.
- A9a-34: accent equals the verses colour (owner's decision).

Files: /tmp/claude-0/s/691897617006/scratchpad/audit/findings/A9a.jsonl, /tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A9a.jsonl, /tmp/claude-0/s/691897617006/scratchpad/audit/connections/A9a.jsonl, /tmp/claude-0/s/691897617006/scratchpad/audit/notes/A9a.md; evidence in /tmp/claude-0/s/691897617006/scratchpad/audit/agents/A9a/.
