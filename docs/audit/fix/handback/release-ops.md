# release-ops — hand-back (running record)

Builder of work package **release-ops** (release script, day-to-day scripts, GitHub workflows, RELEASING.md).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/release-ops`; ports 5370, 5371 (rehearsals on PORT_BASE 5870,
outside every assigned range). Started 6 Dec 2026, ~06:05 UTC.

## Done (marked with scripts/audit/mark.py)
- **A10d-10** savepoint.sh exits 1 when the push fails ("NOT PUSHED: …"); wait_and_release.sh shows the save's lines
  and stops on a failed save; `/qa-report/` and `/liveprobe-out/` in .gitignore (qa-smoke moved the default outputs).
- **A10d-12** verify_live.sh decides on everything it prints (noindex, enforced/ready/valid, 401 on ten data paths +
  HEAD, public head, manifest, robots.txt); `-` = check whatever is live; `VERIFY_JSON=<file>`; exit 0/1/2.
- **A10d-23** release.sh stops on a clone too shallow to find the data commit, and names the repair.

## In progress (06:50)
- Rehearsal of going back (PUSH=0, app commit of release 14 `58fbba3`, its own tests): export, type check, build,
  smoke 82/82, looks 88/88 passed; behaviour tests running.

## Changes to scripts the coordinator uses right now (each a small, complete edit; how they are called is unchanged)
- `scripts/ops/savepoint.sh` — exit 1 + "NOT PUSHED" when every push fails; "Type-check: clean | N errors" trailer
  when the shared check covers the saved tree (TSC_RESULT/TSC_STAMP for another check); `mkdir -p LOCK_DIR`;
  **06:47 (coordinator's request)** `git add -A` retried 5× (2 s apart), then "NOT COMMITTED: git add failed (index
  busy?)" and exit 1 — never "nothing to commit" after a failed add; **06:47 (A10d-13, docs-records)** a push refused
  because origin has commits this checkout lacks: fetch, merge under the repository lock when `git merge-tree` says
  they merge cleanly (never rebase, never force), push again; otherwise a line saying to merge by hand, exit 1.
  Tested in a scratch repository: clean merge → pushed, exit 0; conflicting commit → nothing touched, exit 1; busy
  index → NOT COMMITTED, exit 1.
- `scripts/ops/wait_and_release.sh` — its own type check result goes to savepoint (trailer); the save's lines are shown;
  a failed save stops it ("nothing released").
- `scripts/ops/with_data_lock.sh` — `mkdir -p LOCK_DIR`.
- `scripts/ops/sync_source.sh` — `mkdir -p LOCK_DIR`; ends with the links check (exit 1 on a broken reference).
- `scripts/ops/verify_live.sh` — rewritten (A10d-12); also notes whether the data repository answers an anonymous raw
  request (public today: a note; `PRIVATE_REPO=1` makes it a failure).
- `scripts/ops/record_release.py` — optional `release_json` (the run's WORK_DIR/release.json fills vatlas, app, data,
  checks; refuses a run that did not release) and `verify_json`; also writes `releases/<n>.json`. Old calls unchanged.
- `scripts/release/release.sh` — installed by atomic rename (no release was running): see "release.sh" below.

## release.sh (installed 06:32, 06:36, 06:40; rehearsed with PUSH=0 on a copy of v-atlas)
New: `TESTS_FROM=commit` (default; the tests of the released commit run against this repository's data — an
earlier commit is tested with its own address list) or `tree`; stage **links** (scripts/qa/links.py, map in
WORK_DIR/links/map.json); stage **fidelity** (every scripts/qa/fidelity/*.{mjs,cjs,py} not starting with `_`, nor
lib.*); **looks** (smoke in light + sepia at desktop and phone width on the reading pages and lists); behaviour tests
at **phone size by default** (FLOWS_MOBILE=0 skips); `FLOWS_FAIL_ON_FLAKY=1` (flaky stops; default: named in the
RESULT line); the **sync guard** (`scripts/changelog.py check`, provenance's A6a-34) before the export; the **globe
module check** (`scripts/vendor/globe_gl.mjs --check`, timeplace-places' A9c-07) after the type check; the Lovable
clone must be on `main` (`LOVABLE_BRANCH`, docs-records' A10d-08); **WORK_DIR/release.json** (what was released,
each stage's result, what changed since the last recorded release). Still: stops at the first failure, pushes
nothing then (rehearsal 1 on `5d07fec` stopped at the type check: "does not type-check", exit 1).

## New files (mine)
- `scripts/qa/links.py`, `scripts/qa/links_known.json` (unowned folder scripts/qa — new files only; qa-smoke told).
- `scripts/ops/doctor.sh` (read-only pre-flight), `scripts/ops/check_handoff.py` (every file/command HANDOFF.md,
  docs/RELEASING.md and CLAUDE.md name exists and parses).
- `.github/workflows/app-checks.yml` (by hand, and on a push that adds a release record), `.github/workflows/live-watch.yml`
  (every 2 h verify_live.sh; daily signed-out browser).

## Answers to requests
- (being written)

## Left
- (being written)
