# Independent review of Vāṇī Atlas — 6 December 2026

This folder is the reviewer's report. It was written on the reviewer's own branch
(`claude/festive-meitner-5ifye5`); nothing outside `docs/audit/` was changed.

| File | What it is |
|---|---|
| `AUDIT_REPORT.md` | The report: summary, the ten most important findings, the gap matrix for every row of the feature tracker, the connection map, the defects ranked by severity, design rules and accessibility, speed, the lock and privacy verdict, where the documents are not true, what could not be checked, and the owner checks |
| `findings.jsonl` | Every finding, one JSON object per line, de-duplicated, ids stable: `id, area, route, tracker_row, kind, severity, title, steps, expected, actual, evidence, probable_file, suggested_fix, effort`, and where they apply `reported_by`, `also_reported_by` (merged duplicates), `recheck` (state at the newest commit), `second_look` (the result of a second reviewer's try), `severity_note`, `related` |
| `ROADMAP.md` | Upgrades for the later stages: problem, proposal, effort, impact, dependency — with the five to do first, and every reviewer's ideas in an appendix |
| `annex/DEFECTS_MEDIUM.md`, `annex/DEFECTS_LOW.md` | The medium and low findings as tables |
| `annex/GAP_MATRIX_FULL.md`, `annex/CONNECTION_MAP_FULL.md` | The longer forms of the two big tables |
| `annex/MERGED_IDS.md` | Where a finding id went that is not in `findings.jsonl`: merged into another, fixed by the builders meanwhile, or withdrawn |
| `reviewers/` | Each reviewing agent's own files as written: `findings/`, `matrix/`, `connections/`, `notes/` (what was checked, design-rule table, accessibility, figures, what could not be checked), `reports/` (closing summaries), `second-look/` (the second tries of the critical and high findings), `recheck/` (the look at release 14) |
| `checks/` | Logs of the reviewer's own runs: the published site from outside (signed out only), the lock suites on local copies of the published program with made-up users, the project's test suites, speed |
| `evidence/` | Screenshots (reduced) and logs cited by the findings. A path that starts with `scratch:` was in a reviewer's temporary folder and is not kept; the values it held are quoted in the finding |
| `tools/` | Scripts the review used (crawler, speed measurement, browser helper) |

**Commit reviewed:** `4274632bdf223074aa643a62d6c7bfea74b5496e` (builders' branch, 00:09 UTC, 6 December 2026). The
builders released four more times while the review ran; every finding was re-checked against the newest commit
`1814c1f3c` (release 14) and says how it stands there.

**Privacy:** no e-mail address, key, token or password is stored in this folder; every file passed a filter that
replaces them, and screenshots of screens that show addresses were not kept.

**Where to start:** `AUDIT_REPORT.md` §1 (two pages), then §4.1–4.2 (the critical and high findings), then
`ROADMAP.md` ("The five to do first").
