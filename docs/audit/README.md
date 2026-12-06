# Independent review of Vāṇī Atlas — working folder

**Status: IN PROGRESS — interim save** · last saved 2026-12-06 02:07 UTC

The reviewer's session saves everything it has here every few minutes, so that nothing is lost if the session ends early.
Until `AUDIT_REPORT.md` and `ROADMAP.md` appear in this folder, what is here is unfinished: findings are not yet de-duplicated or re-verified, and some reviewers are still at work.

- Commit reviewed: `4274632bdf223074aa643a62d6c7bfea74b5496e` (builders' branch at 00:09 UTC, 6 Dec 2026); findings in changed areas are re-checked against the newer commits (releases 11–14).
- `findings.jsonl` — every finding so far, merged from all reviewers (588 kept: critical 8, high 18, medium 233, low 329; 4 duplicates merged, 3 fixed meanwhile).
- `evidence/` — screenshots (reduced) and logs cited by the findings. A path that starts with `scratch:` was in the reviewer's temporary folder and is not kept; the values it held are quoted in the finding.
- `reviewers/findings|matrix|connections|notes/` — the raw files of each reviewing agent (25 findings files, 22 matrix files, 21 connection files, 22 notes), `reviewers/reports/` — their closing summaries.
- `checks/` — logs of the reviewer's own runs: the published site from outside (signed out only), the lock suites and page tests on a local copy of the published code with made-up users, the project's test suites on the plain build.
- `STATE.md` — where the review stands and what is still to do.

No e-mail address, key or token is stored here: every file passes a filter that replaces them.
