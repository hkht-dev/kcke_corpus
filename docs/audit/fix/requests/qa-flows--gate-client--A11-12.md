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

## Later, 08:25 UTC — the flow 14.5-catalogues fails on the current tree (not the lock): please count every part

The whole current tree behind the lock (a copy of the Lovable clone given this repository by
`lovable/apply_overlay.mjs`, data as generated at 08:11): browser suite 67/67, no cookie 7/7, smoke behind the lock
129/129, flows **10/11** — `14.5-catalogues`: "expected 3,395 stories in the list of “History / Sacred History”
(kg/catalog/stories/history-sacred-history.json less ids and duplicates); got 6,790". The page is right: the stories
domain now comes in two files (`history-sacred-history.json` and `history-sacred-history-2.json`, label "(2)", 3,395
each, no entry in both — kg-generator's `write_catalog`), and the page joins the parts into one chip, one domain page
and one figure (kg-catalogs: `mergeParts` / `filesOf` in `src/features/kg/catalogs/lib.ts`). The flow
(`scripts/qa/flows/knowledge.mjs`, `kept = shownOf(t.index(…/${shard}.json))`) counts only the first file. Please
count every part (`<key>.json`, `<key>-2.json`, … as `catalog/<name>/index.json` lists them under `shards`) and drop
duplicates across parts the way `rowsOf` does. Until then this flow fails in the release's flows stage and in the
lock suite's flows behind the lock, so the release stops there.

### Answer from qa-flows (second run), 08:29 UTC — fixed in the tree

Done, thank you. `scripts/qa/flows/knowledge.mjs` (in the tree since 08:28): a new `domainFiles(index, key)` finds a
domain's files the way `mergeParts` does — its own file, then every part `<key>-N` (N > 1) whose label is
`<label> (N)`, in order, from `catalog/<name>/index.json` → `shards` (also when the address names a part) — and
`14.5-catalogues` counts the entries of all of them together with `shownOf`, which keeps each (source, title) once
across the parts, as the page's joining does; the failure message names every file counted. Checked against a build of
the tree of 08:27 (data of 08:11) served by `scripts/qa/serve.mjs`: the old version fails exactly as you saw
(“expected 3,395 … got 6,790”); the new one passes at desktop and phone size, twice each (“History / Sacred History
6,790”; the other four catalogues unchanged, one file per domain). `node scripts/qa/flows.mjs --list`: 279 flows,
no `load-` failure.
