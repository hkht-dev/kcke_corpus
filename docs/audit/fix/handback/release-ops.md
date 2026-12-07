# release-ops — hand-back

Builder of work package **release-ops** (release script, day-to-day scripts, GitHub workflows, RELEASING.md).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/release-ops`; ports 5370, 5371 (rehearsals on PORT_BASE 5870 and
5880, outside every assigned range). Worked 6 Dec 2026, 06:05–07:55 UTC. No git command that writes; nothing under the
mirrors touched; nothing written into /home/user/v-atlas (rehearsals on copies), nothing pushed.

## Findings (status recorded with scripts/audit/mark.py) — 22: 13 fixed, 9 partly

| Status | Findings |
| --- | --- |
| fixed (13) | A10d-10, A10d-12, A10d-23, A10a-20, A10d-30, A10d-25, A10d-26, A8a-22, A11-06, A10d-11, A12-14, A12-15, U17 |
| partly (9) | A10a-02 (rendered links not followed), A10d-05 (HANDOFF/tracker lines: docs-records), A11-07 + A11-22 + U12 (workflow written, not yet run on GitHub; unit tests/lint need dependencies), A15-17 (console script; must be run signed in), A8b-23 (live watch; more checks listed), A6b-15 (watch done; /pipeline display not mine), U13 (watch + way back done; database back-ups: owner) |

## What the coordinator must do
1. **New stop: the data check.** `release.sh` now runs `scripts/build_all.py --check` (index-a, A10c-23) and stops
   when shipped data is older than its generators — at 07:20 index, graph, coverage, kg, search and sem were stale.
   Regenerate first (`LOCK_DIR=… bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py`, save, push), or
   release with `DATA_CHECK=0` and say why. `DATA_VERIFY=1` (about 10 min) for a release that carries regenerated data.
   Regenerating also clears the links stage (docs-records, 07:19: 111 broken person links in `public/kg/asked/`).
2. **Fidelity stops releases**: `prose` fails on the working tree (9 differences), letters and songs report faults
   until letters-people and songs fix their pages: `FIDELITY_SKIP="letters songs prose"` with the reason, or wait.
3. **Expect long releases**: 129 smoke addresses, the looks pass, about 270 flows at desktop **and** phone size (70
   phone flows took 14 min at load 90), the fidelity checks (talks 4 min). `FLOWS_MOBILE=0` halves the flows (say why).
4. **Push the saves**, then Actions → App checks → Run workflow, and Actions → Live watch → Run workflow; look at both.
5. **After the next release**: `verify_live.sh <deployment>` now also requires lock-server's headers (`EXPECT_HEADERS`
   is 1 when a deployment id is given): `pagefind-ui.js` 401, frame-ancestors, permissions-policy, the fixed preview
   picture. Once they pass, set `EXPECT_HEADERS: "1"` in `.github/workflows/live-watch.yml`. Release note (lock-server):
   the server lock now fails closed; nothing changes on Lovable.
6. **Record with** `"release_json": "<WORK_DIR>/release.json"` and `"verify_json"` in record_release.py's JSON; it
   writes `releases/<n>.json`, whose save starts the app checks.
7. Owner decisions to pass on: the repository is public (decision 1; then `PRIVATE_REPO: "1"` in live-watch.yml);
   database back-ups (Lovable Cloud) are not visible from here; run `scripts/ops/edge_check.js` signed in once;
   unit tests and lint need new dependencies.
8. `scripts/release/dbg-before-approve.png` (a debug screenshot of the browser suite, made-up people only, referenced
   by nothing) was committed at a save: gate-client's to remove.

## Changes to scripts the coordinator uses (each a small, complete edit; how they are called is unchanged)
- `scripts/release/release.sh` — installed by atomic rename (cp + mv; a running bash keeps the old file); now md5
  `4e8128d28f44`. Still stops at the first failure and pushes nothing then. New since release 14:
  - `TESTS_FROM=commit` (default) | `tree`: smoke list, flows, links/fidelity checks **and the two lock suites** of the
    released commit; **the tests read the data the release ships** — a data folder of the working folder that differs
    from the data commit is exported from it into `WORK_DIR/tests` (going back to release 14: index and pagefind).
  - stages: sync guard (provenance A6a-34) before the export; Lovable clone must be on `LOVABLE_BRANCH` (main); globe
    module check after the type check; **data check** (`DATA_CHECK`, `DATA_VERIFY`); links; fidelity (`FIDELITY`,
    `FIDELITY_SKIP`); **db rules** (lock-server's `supabase/tests/test_rules.sh`, `DB_RULES`); smoke; looks
    (`SMOKE_LOOKS`, `SMOKE_LOOKS_ONLY`); flows at desktop and phone size (`FLOWS_MOBILE`, `FLOWS_FAIL_ON_FLAKY`,
    `FLOWS_CONSOLE`); `EXTRA_CHECKS` (default doclint); `WORK_DIR/release.json`; the RESULT line names every stage.
- `scripts/ops/savepoint.sh` — exit 1 + "NOT PUSHED" when the push fails; "Type-check: …" trailer; `mkdir -p LOCK_DIR`;
  `git add -A` retried 5× then "NOT COMMITTED", exit 1; a push refused because origin has commits this checkout lacks →
  fetch, clean merge under the repo lock (merge-tree first; never rebase/force), push again, else "merge by hand".
- `scripts/ops/wait_and_release.sh` — passes its type-check result to the save; a failed save stops it.
- `scripts/ops/with_data_lock.sh` — `mkdir -p LOCK_DIR`.
- `scripts/ops/verify_live.sh` — every check decides; `-` = whatever is live; `VERIFY_JSON`; exit 0/1/2; the public
  data repository is a note (`PRIVATE_REPO=1` → failure); lock-server's headers under `EXPECT_HEADERS`.
- `scripts/ops/record_release.py` — optional `release_json` / `verify_json`; writes `releases/<n>.json`.
- Not on the coordinator's list: `scripts/ops/sync_source.sh`, `scripts/ops/watch_source.sh` (sync's requests),
  `.github/workflows/verify-mirror.yml` (workflow_dispatch; pinned), `verify-stage4.yml` (pinned), `.gitignore`.

## New files
`scripts/qa/links.py`, `scripts/qa/links_known.json`, `scripts/ops/doctor.sh`, `scripts/ops/check_handoff.py`,
`scripts/ops/edge_check.js`, `.github/workflows/app-checks.yml`, `.github/workflows/live-watch.yml`.

## Rehearsals (PUSH=0, copies of v-atlas in scratch)
1. 06:32 `5d07fec`: stopped at the type check, exit 1, nothing pushed.
2. 06:38 back to release 14's `58fbba3`: smoke 82/82, looks 88/88; its old flow runner timed out at load 100 (stopped).
3. 06:55 `58fbba3`, `TESTS_FROM=tree`: links "801,763 references, none broken"; **prose FAIL → stopped**, exit 1.
4. 06:58 back again (`FLOWS=0 SMOKE_LOOKS=0`): **server lock 101/162** — today's suite against the old build → the lock
   suites now come from the commit too.
5. 07:15 the same: smoke 81/82 (`/embed/today` empty: the old app on today's data) → the tests now read the data
   commit's files.
6. 07:20 the same: index and pagefind exported from the data commit, smoke 82/82, the commit's server lock 56/56;
   its browser suite ran and failed only on its own fixed waits at load 90 (first search 20.5 s > 20 s, a screenshot
   > 30 s — later suites wait 90 s for this). 18½ minutes; nothing pushed. Written into RELEASING §5a.
7. 07:44 talks-text's `talks.mjs` run the way the fidelity stage runs it (export of `875b42b`, tests folder,
   `FIDELITY_OUT`): PASS, 3,854 talks, 245 s at load 90.

## Answers to requests (written into each request file)
docs-records A10d-08, A10d-13, A10c-16; provenance A6a-34; qa-flows A11-20; timeplace-places A9c-07; sync A10e-21,
A10c-08, A10d-09; coordinator savepoint-add; qa-smoke A9c-16; fidelity U16; lock-server A8b-01; index-a A10c-23;
talks-text A12-01 (talks.mjs runs in the fidelity stage).

## Requests written
docs-records (HANDOFF/tracker lines, items 1–16), lock-server (A15-17 header checks, A8a-22 database stage — both done
by them), qa-flows (touch versions of 1.5-share, 7.2-heat, 8.5-highlight), qa-smoke (A10d-10 output folders — done),
fidelity and talks-text (the stage's contract).

## Left
- A10a-02: follow the links the app renders (a crawl in the smoke test — qa-smoke).
- A11-07/A11-22/U12: the first run on GitHub; unit tests and lint (dependencies: owner).
- A15-17: run scripts/ops/edge_check.js signed in on the live site and record the table.
- A8b-23: the further checks in its status line; A6b-15: /pipeline display; U13: database back-ups (owner).
- Going back end to end (A10d-11 is fixed): its browser stage still has to be seen passing at a normal load.

## Partly-done pass (third account, from 2026-12-07T05:45Z)

Scratch `/tmp/claude-0/s/341990495187/scratchpad/b2/`, ports 4921/4922. No git command that writes; nothing pushed;
no workflow triggered (GitHub read only: `gh run view`, `gh api` GETs).

| Finding | Now | What was done |
|---|---|---|
| A10a-02 | fixed | new `scripts/qa/crawl_links.mjs` + stage "rendered links" of release.sh (`CRAWL=0` skips) + a step of app-checks.yml: on a build of the tree PASS — 132 pages, 3,767 targets vs 92 route patterns, 69 file links, 317 pages opened, none dead (614 s at load ~20; expect ~5 min on a quiet machine) |
| A15-17 | fixed | `verify_live.sh` records at every check, through the public `/pagefind/pagefind.js` (same `fetchData` of the data proxy): gzip, etag, 304, X-Data-Cache twice, X-Data-Ref. Live 7 Dec: gzip, 304, pin 34d4c6ece2bb = release 16 — **the edge cache never answers HIT** on Lovable's host (note to lock-server: `requests/lock-server--release-ops--A15-17-edge-cache.md`) |
| A8b-23 | fixed | `verify_live.sh`: HSTS/nosniff/referrer policy, pass cookie attributes (from `DELETE /api/access/session`), no pass cookie for a stranger, HTML of 4 pages = empty shell, robots/manifest/sw.js = files of the newest release record's app commit, no image under /og/. New `scripts/ops/signin_requests.cjs` (hosts/methods allow-list; the host's visit counter `/__l5e/trackevents` POSTs on every page — allowed, printed). live-watch.yml: `EXPECT_HEADERS: "1"`, fetches the release commit, signin_requests in the browser step, a failed run opens/comments one issue (built-in token, `issues: write`). Live: all pass; negatives: local unlocked build 22 failures, planted page 3 kinds caught |
| A6b-15 | partly | release.sh writes `source_checked {at, head}` (from $LOCK_DIR/source-watch.txt) into release.json → releases/<n>.json. Left: one sentence on /pipeline — request `requests/pipeline--release-ops--A6b-15.md` |
| A11-07 | fixed | app-checks ran on GitHub (records of releases 15, 16): code green, smoke 132/132, looks 156/156, flows 288/289 (`audit-search-unavailable` red on GitHub only → `requests/search--release-ops--A11-07.md`). New unit tests, no dependency: `scripts/qa/unit/{_app.mjs,refs.test.mjs,flowlib.test.mjs}` (`node --test scripts/qa/unit/*.test.mjs`, 12/12), stage "unit" of release.sh (`UNIT=0`), a step of app-checks; app-checks also on a pushed sync (SOURCE.json) and daily; browser steps after smoke run even after a failure |
| A11-22 | needs-owner | as A11-07; owner: default branch, ESLint dependency |
| U12 | fixed | as A11-07 |
| A10d-05 | fixed | docs-records had done HANDOFF §4.2 and row 17.9; RELEASING §5 step 3 now says publishing is the owner's Publish → Update (deploy_project does not reach the site) |
| U13 | needs-owner | watch + way back built; owner: Lovable Cloud database back-ups; default branch |
| U16 (fidelity) | fixed | release 16 ran the stage with all five checks PASS (releases/16.json); re-run here 7 Dec 05:46–05:50: all exit 0 |

Also (coordinator's requests of 7 Dec): `routes` (scripts/qa/routes_check.mjs) is now in the default EXTRA_CHECKS
(`"doclint routes"`, stops the release; answer in `requests/release-ops--shared-text--A10a-19.md`); `motion` is an
optional EXTRA_CHECKS name (`smoke.mjs --motion`; answer in `requests/release-ops--qa-flows--A11-24.md`); the kg
verify note says about 5 minutes (308 s), release.sh and RELEASING.md.

**Found on the way (owner):** the repository's default branch is still `claude/kind-dirac-nvp8a3` (last commit 6 Dec
10:05). GitHub runs scheduled workflows from the default branch: the live watch has run twice (6 Dec 17:10, 7 Dec
00:14) with that branch's old scripts, and the new daily app checks would not run. Settings → General → Default
branch → `claude/compassionate-bohr-3mtvzb`.

**release.sh** (now with stages unit, rendered links; record keys unit, rendered_links, source_checked; EXTRA_CHECKS
routes, motion) — replaced by rename, no release was running. Not rehearsed end to end in this pass (the machine's
load was 15–22); each new part was run on its own: the unit command, crawl_links.mjs on a build of the tree, the
extra_check function extracted from release.sh (routes, doclint).
