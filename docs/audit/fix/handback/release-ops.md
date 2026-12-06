# release-ops — hand-back

Builder of work package **release-ops** (release script, day-to-day scripts, GitHub workflows, RELEASING.md).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/release-ops`; ports 5370, 5371 (rehearsals on PORT_BASE 5870 and
5880, outside every assigned range). Worked 6 Dec 2026, 06:05–07:10 UTC. No git command that writes; nothing under the
mirrors touched; nothing written into /home/user/v-atlas (rehearsals on copies), nothing pushed.

## Findings (status recorded with scripts/audit/mark.py)

| Status | Findings |
| --- | --- |
| fixed | A10d-10, A10d-12, A10d-23, A10a-20, A10d-30, A10d-25, A10d-26, U17, (A11-06, A10d-11: see "Rehearsals") |
| partly | A10a-02 (rendered links not followed), A10d-05 (HANDOFF/tracker lines: docs-records), A11-07 + A11-22 + U12 (workflow written, not yet run on GitHub; unit tests/lint need dependencies), A12-14 + A12-15 (stage runs every fidelity check; talks/mark-up checks not in yet), A15-17 (console script; owner must run it signed in), A8b-23 (live watch; more checks listed), A6b-15 (watch done; /pipeline display not mine), U13 (watch + way back done; back-ups: owner) |
| deferred | A8a-22 (database rules stage: plan sent to lock-server) |

## What the coordinator must do
1. **Push the saves** (the new workflows run only from GitHub): then Actions → App checks → Run workflow once, and
   Actions → Live watch → Run workflow once, and look at both runs.
2. **Fidelity stops releases now**: `prose` FAILS on the working tree (9 chapter headings, "[-Chapter Five-]" …), and
   fidelity reports letters and songs failing until letters-people and songs fix their pages. Until then release with
   `FIDELITY_SKIP="letters songs prose"` (or `FIDELITY=0`) and say why in the notes — or wait for the fixes.
3. **Expect long releases**: 129 smoke addresses, the looks pass, and 184 flows at desktop **and** phone size (new
   default). Under the audit build's load (50–100) that is about an hour; `FLOWS_MOBILE=0` halves the flows (say why).
4. **Record releases with** `"release_json": "<WORK_DIR>/release.json"` and `"verify_json"` (VERIFY_JSON of
   verify_live.sh) in record_release.py's JSON; it writes `releases/<n>.json`, whose save starts the app checks.
5. After the audit build: regenerate qa-smoke's baselines and consider `EXTRA_CHECKS="doclint design strict phone"`.
6. Owner decisions to pass on: the repository is public (data readable on GitHub without approval — the live watch
   notes it; set `PRIVATE_REPO: "1"` in live-watch.yml once private); unit tests/lint need new dependencies; database
   back-ups (Lovable Cloud) are not visible from here.

## Changes to scripts the coordinator uses (each a small, complete edit; how they are called is unchanged)
- `scripts/ops/savepoint.sh` — exit 1 + "NOT PUSHED" when the push fails; "Type-check: …" trailer when the shared check
  covers the saved tree (TSC_RESULT/TSC_STAMP for another check); `mkdir -p LOCK_DIR`; **`git add -A` retried 5× then
  "NOT COMMITTED: git add failed (index busy?)", exit 1** (coordinator's request); **a push refused because origin has
  commits this checkout lacks → fetch, clean merge under the repo lock (git merge-tree first; never rebase/force), push
  again; otherwise "merge by hand", exit 1** (docs-records' A10d-13). Tested in scratch repositories.
- `scripts/ops/wait_and_release.sh` — passes its own type-check result to the save (trailer); shows the save's lines;
  a failed save stops it ("nothing released").
- `scripts/ops/with_data_lock.sh` — `mkdir -p LOCK_DIR`.
- `scripts/ops/verify_live.sh` — rewritten (A10d-12): every check decides; `-` = whatever is live; `VERIFY_JSON`;
  exit 0/1/2; notes the public data repository (`PRIVATE_REPO=1` → failure).
- `scripts/ops/record_release.py` — optional `release_json` / `verify_json`; writes `releases/<n>.json`.
- `scripts/release/release.sh` — installed by atomic rename (cp + mv; a running bash keeps the old file). New:
  `TESTS_FROM=commit` (default) | `tree`; sync guard (provenance A6a-34) before the export; Lovable clone must be on
  `LOVABLE_BRANCH` (main; docs-records A10d-08); globe module check (timeplace-places A9c-07) after the type check;
  stages links, fidelity (`FIDELITY=0`, `FIDELITY_SKIP`), looks (`SMOKE_LOOKS`, `SMOKE_LOOKS_ONLY`), phone flows by
  default (`FLOWS_MOBILE=0`), `FLOWS_FAIL_ON_FLAKY=1` (default: flaky named, not stopping — qa-flows A11-20),
  `EXTRA_CHECKS` (qa-smoke's scripts by name, default doclint); `WORK_DIR/release.json`; RESULT line lists every stage.
  Still stops at the first failure and pushes nothing then.
- Also changed (not on the coordinator's list): `scripts/ops/sync_source.sh` (mkdir; links check at the end; sync's
  A10e-21 summary/refusal handling), `scripts/ops/watch_source.sh` (sync's A10d-09 version + per-folder counts, NEW
  folder mark, source-watch.txt), `.github/workflows/verify-mirror.yml` (workflow_dispatch; actions pinned),
  `.github/workflows/verify-stage4.yml` (actions pinned), `.gitignore` (unowned: `/qa-report/`, `/liveprobe-out/`).

## New files
`scripts/qa/links.py`, `scripts/qa/links_known.json`, `scripts/ops/doctor.sh`, `scripts/ops/check_handoff.py`,
`scripts/ops/edge_check.js`, `.github/workflows/app-checks.yml`, `.github/workflows/live-watch.yml`. `releases/` is
created by record_release.py at the next release.

## Rehearsals (PUSH=0, copies of v-atlas in scratch)
- 06:32 `5d07fec` (default settings): stopped at the type check — "does not type-check", exit 1, nothing pushed.
- 06:38 going back to release 14's app commit `58fbba3` with its own tests: export, type check, build 0:43, smoke
  82/82 (its own list; today's list has 129), looks 88/88; behaviour tests (its old runner, no load stretch) timed out
  at load 100 — stopped by me (exit 143, servers stopped, lock released).
- 06:55 `58fbba3` with `TESTS_FROM=tree`, `FIDELITY_SKIP="letters songs"`: sync guard ok, links "801,763 references
  checked, none broken", fidelity ran, letters skipped, **prose FAIL (9 differences) → stopped, exit 1**.
- 06:58 going back again with `FLOWS=0 SMOKE_LOOKS=0` to reach the end: see the result line below.

## Answers to requests (written into each request file)
docs-records A10d-08, A10d-13, A10c-16; provenance A6a-34; qa-flows A11-20; timeplace-places A9c-07; sync A10e-21,
A10c-08, A10d-09; coordinator savepoint-add; qa-smoke A9c-16 (item 7 belongs to lock-server); fidelity U16.

## Requests written
docs-records (HANDOFF/tracker lines, items 1–16), lock-server (A15-17 header checks, A8a-22 database stage, qa-smoke's
locked smoke), qa-flows (touch versions of 1.5-share, 7.2-heat, 8.5-highlight), qa-smoke (A10d-10 output folders —
done by them), fidelity and talks-text (the stage's contract).

## Left
- A10a-02: follow the links the app renders (a crawl in the smoke test — qa-smoke).
- A11-07/A11-22/U12: first run on GitHub; unit tests and lint (dependencies: owner).
- A12-14/A12-15: talks-text's talks check and a mark-up check join scripts/qa/fidelity/.
- A15-17: run scripts/ops/edge_check.js signed in and record the table; lock-server's header checks.
- A8b-23: the further checks listed in its status line; A6b-15: /pipeline display; A8a-22: lock-server's script.
- U13: database back-ups (owner).
