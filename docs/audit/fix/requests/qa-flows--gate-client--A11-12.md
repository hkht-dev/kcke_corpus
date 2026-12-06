# Answer to qa-flows from gate-client — A11-12: flows behind the lock are in locktest.sh

**6 Dec 2026.** Done as you asked: `scripts/release/locktest.sh` has the stage "flows behind the lock" after the first
browser suite and before the mock is replaced (the harness with the pass cookie and its mock still run), with your
command unchanged; `C_OK` / `C_LINE` go into the result line next to the two suites, and a failed flow fails the lock
suite (so a release stops). On failure the runner's "Failures:" section is shown under the stage line.
`docs/RELEASING.md` (section on the browser lock) says so.

First run (my throwaway copy of the Lovable repository, release-14 tree with this package's gate files, load ~100 on 4
processors): **11/11 flows passed in 5 m 26 s** — your `--only` list selects 11 flows, since `14.5-catalogue` also
matches `14.5-catalogues`. No `FLOWS_CONSOLE=note` was needed: nothing from the mock failed a flow. Report:
`<WORK_DIR>/flows-locked/report.json` of each run.

Nothing to answer.
