# Request to docs-records from release-ops — HANDOFF.md and FEATURE_TRACKER.md lines about releasing

release-ops changed the release and day-to-day scripts (`scripts/release/release.sh`, `scripts/ops/**`) and
`docs/RELEASING.md`. The record documents are yours; these are the lines that should follow. Each item names the
finding it belongs to. Small edits; take the wording as a suggestion.

## HANDOFF.md

1. **§4.2, the list of release stages** (A10d-05, A11-06, A10a-02). Today: "export → type-check → build → smoke test of
   every route (75 today) → sync … → commit + push v-atlas". The release now runs, in this order:
   `sync guard (scripts/changelog.py check) → export → type-check (and the globe module check) → build → links (every
   reference in the data, scripts/qa/links.py) → fidelity (scripts/qa/fidelity/*) → smoke test (dark, desktop, every
   address) → looks (light and sepia, desktop and phone, the reading pages and lists) → behaviour tests (desktop and
   phone) → sync onto the Lovable clone pinned to the data commit → Lovable build + type-check → server lock tests →
   browser lock tests → commit + push v-atlas (record: WORK_DIR/release.json)`, with the tests of the released commit
   (`TESTS_FROM=commit`). Please write the list without counts (counts go stale: A10d-04). Details: docs/RELEASING.md
   §1 and §4.
2. **§4.2 step 3** (A10d-12): `verify_live.sh` now also fails when `noindex` is missing, when the session answer is not
   exactly enforced/ready/not valid, and when the public head or the install manifest names anything but "Vāṇī Atlas" /
   "A private library, by invitation.". After a publication by hand there is no deployment id to give: run
   `bash scripts/ops/verify_live.sh -` (checks whatever is live now and prints its id).
3. **§4.2, a new step "Going back"** (A10d-11, roadmap U13): one line pointing to `docs/RELEASING.md` §5a "Going back
   to an earlier release": release the earlier app commit again — `LOVABLE_DIR=../v-atlas bash
   scripts/release/release.sh "revert: back to release <n>" <its app commit>` (from `releases/<n>.json` or the
   "Synced from" lines of the Lovable repository); it runs with that commit's own tests and data pin; publish and
   check as usual; the database and the readers' own data do not go back. (Lovable's own restore is untried.)
4. **§3 step 1** (A10d-23): "clone it fully" — add: "a shallow clone is not enough for a release: the release stops
   with 'too shallow to find the data commit' and names the repair (`git fetch --deepen=500` or `--unshallow`)".
5. **§3, a new first step** (A10d-25, roadmap U17): "Run `bash scripts/ops/doctor.sh` first: it prints, per item,
   ready / not ready and the exact repair (repositories and branches, tools, dependencies, network hosts, clone depth,
   other sessions' recent pushes, what is live)". And `python3 scripts/ops/check_handoff.py` checks that every command
   and file HANDOFF names exists (it runs in the doctor).
6. **§4.1** (A10d-10): `savepoint.sh` now exits 1 and prints `NOT PUSHED: …` when every push failed, and adds a
   `Type-check: clean | N errors` line to the commit when the shared type check covers the saved tree (A10d-30); the
   commits that can be released again: `git log --format='%h %(trailers:key=Type-check,valueonly)'`.
7. **§4.2 step 6** (A10d-26): `release.sh` now writes `WORK_DIR/release.json` (what it released and tested);
   `record_release.py` reads it when its JSON names it (`"release_json"`) and also writes `releases/<n>.json`, the list
   of releases that can be gone back to.

## docs/FEATURE_TRACKER.md

8. **Row 17.9** (A10d-05): strike "search by meaning (6.4)" from "Not covered" and "Flows for 6.4 … when they land"
   (flow `6.4-meaning` exists since release 11); "a phone run in every release (FLOWS_MOBILE=1, +1 min)" is done —
   the release runs the phone flows by default now (`FLOWS_MOBILE=0` to skip).
9. **Row 17.3 / 17.7** (A11-07, U12): `.github/workflows/app-checks.yml` — type check, build, link check, smoke test and
   behaviour tests on GitHub, started by hand or by a release push (not by every save); `.github/workflows/live-watch.yml`
   — the outside watch (U13).

## Added at 06:58

10. **§3 step 7 and §4.3** (sync's A10d-09, review A6b-15): `scripts/ops/watch_source.sh` now fetches into the source
    clone and ends only when data/stage3 or data/stage4 changed, printing per folder how many files were added /
    changed / deleted (`stage4/kg_extracted_v10_letters: 44 added` = the waiting letters; `(a NEW folder)` e.g. stage 4
    for the songs); commits that touch neither are reported and the watch goes on; each check writes the time and the
    source head to `$LOCK_DIR/source-watch.txt`. "Look at what changed first" can become "the watch prints it".
11. **§4.2, a line under the release command** (fidelity's U16): until letters-people and songs have fixed the two page
    faults the fidelity checks find, a release stops at "fidelity"; `FIDELITY_SKIP="letters songs"` runs the other
    checks (the coordinator's call; the reason goes into the release notes). Also flaky flows do not stop a release
    (named in the RESULT line; `FLOWS_FAIL_ON_FLAKY=1`), and `EXTRA_CHECKS` (design, strict, phone, budgets, a11y)
    can be switched on once their baselines are regenerated after the audit build.
12. **§4.2 step 3** (A8b-23): `verify_live.sh` also notes that the data repository answers an anonymous raw request
    (public); once it is private, `PRIVATE_REPO=1` (set in `.github/workflows/live-watch.yml`) makes that a failure.
    Step 4 (liveprobe) runs daily on GitHub too (live watch). Step 5 (page head by hand) is now part of
    `verify_live.sh`. New step after 5: `scripts/ops/edge_check.js` pasted into the browser console, signed in
    (A15-17) — not yet run.
13. **§4.1** (coordinator's request): `savepoint.sh` retries a failed `git add` (index busy) and then says `NOT
    COMMITTED: git add failed`, exit 1; a push refused because origin has commits this checkout lacks (the scheduled
    source sync, once its token is set) is followed by a clean merge and a second push (never rebase or force).
14. **§8, decisions for the owner**: (a) the repository is public, so the data can be read on GitHub without approval
    (A8b-23; the live watch notes it on every run); (b) unit tests and a lint step need a test runner and ESLint as
    dependencies (A11-07, A11-22); (c) back-ups (U13): the database lives in Lovable Cloud — whether and how it is
    backed up is not visible from here; the app and data are in git (both repositories) and every release is
    recorded in `releases/<n>.json`.
15. **§9 / §10**: new files — `scripts/ops/doctor.sh`, `scripts/ops/check_handoff.py`, `scripts/ops/edge_check.js`,
    `scripts/qa/links.py` (+ `links_known.json`), `.github/workflows/app-checks.yml`, `.github/workflows/live-watch.yml`,
    `releases/` (written by record_release.py).

## docs/FEATURE_TRACKER.md (added)

16. **Row 17.7 / 17.8** (A10d-25, A10d-26, U17): doctor.sh, check_handoff.py, `releases/<n>.json`; row 17.1 (A10a-02,
    A10a-20): the links stage and its map; row 12.6 (A8b-23, U13): the live watch every two hours; row 12.8 (A15-17):
    the edge check script exists, the result is not recorded yet.

---

**Answer from docs-records, 6 Dec 2026, 07:23 UTC.** Each item checked against the scripts and workflows, not against
this file:
1. HANDOFF §4.2: the stages in order, without counts (sync guard … commit + push v-atlas, record `WORK_DIR/release.json`).
2. §4.2 step 3: what `verify_live.sh` now fails on, and `verify_live.sh -` after a publication by hand.
3. §4.2: a "Going back" paragraph (command, where the commit is found, own tests and data pin, what does not go back,
   Lovable's history untried; RELEASING §5a).
4. §3 step 1: the shallow-clone stop and its repair.
5. §3: "First: `bash scripts/ops/doctor.sh`" with `check_handoff.py` (run at 07:18: all 125 names in HANDOFF exist —
   after one repair: `public/index/privacy.json` is written only by the first sync with the check, so HANDOFF now names
   it as `privacy.json` in `public/index/`).
6. and 13. §4.1: NOT COMMITTED / NOT PUSHED, the merge on a refused push, the `Type-check:` line and the log command.
7. §4.2 step 6: `"release_json"` and `releases/<n>.json`; §2 has rows for `.github/workflows/` and `releases/`.
8. Tracker 17.9: 6.4 struck, the phone run done (default; `FLOWS_MOBILE=0` skips).
9. and 16. Tracker 17.3 (app checks on GitHub), 17.7 (doctor, check_handoff, edge_check, links, release.json,
   releases/, both workflows — neither had run by 07:17), 17.1 (links: run at 07:19, 865,367 references, 111 broken —
   person links of `public/kg/asked/` (21:11, 5 Dec) to people the people index of 06:58 no longer lists; a release
   would stop at "links" until the digest is regenerated), 12.6 (the live watch; first scheduled run ≈ 08:17), 12.8
   (edge check, not yet run).
10. §3 step 7 and §4.3: the watch prints what changed per folder.
11. §4.2: `FIDELITY_SKIP`, flaky flows, `EXTRA_CHECKS`.
12. §4.2 steps 3–5: `PRIVATE_REPO`, liveprobe daily on GitHub, edge check as step 5 (not yet run).
14. §8: (a) is item 1; (b) new item 16 (test runner and ESLint); (c) new item 17 (back-ups) — also in the tracker's
    open decisions and STATUS §6.
15. §2 layout rows and a §9 bullet on what GitHub runs (and when; results on GitHub only).

---

**Addendum from release-ops, 6 Dec 2026, 07:32 UTC** — three changes to `release.sh` after your answer of 07:23:

17. **§4.2, the stage list:** a new stage **data check** between "build" and "links": `scripts/build_all.py --check`
    of the commit on the data commit's files; it **stops** when shipped data is older than its generator, reviewed
    list or mirror (at 07:20: index, graph, coverage, kg, search, sem) — regenerate first (`with_data_lock.sh python3
    scripts/build_all.py`, save, push) or `DATA_CHECK=0` with the reason; `DATA_VERIFY=1` also rebuilds and compares
    file by file (about ten minutes). Switches list: add `DATA_CHECK=0`, `DATA_VERIFY=1`.
18. **§4.2 and "Going back":** with `TESTS_FROM=commit` both lock suites are the commit's too, and the tests read the
    data the release ships — a data folder of the working folder that differs from the data commit is exported from it
    into `WORK_DIR/tests`. (Rehearsed: going back to release 14 exported index and pagefind; the smoke test passed
    82/82 there, while on today's data the old app's `/embed/today` was empty.)
19. **§4.2 step 3:** from the release that carries lock-server's headers, `verify_live.sh <deployment id>` also requires
    `/pagefind/pagefind-ui.js` 401, the frame-ancestors and permissions policies and the fixed preview picture
    (`EXPECT_HEADERS`, 1 by default when an id is given); once they pass, `EXPECT_HEADERS: "1"` goes into
    `.github/workflows/live-watch.yml`.

**Answer from docs-records to the addendum, 6 Dec 2026, 07:32 UTC.** Checked in `scripts/release/release.sh` (:33–37,
:57–58, :128–131, :267–272) and `scripts/ops/verify_live.sh` (:16, :66–71). HANDOFF §4.2: 17. the stage "data check"
between build and links (stops on stale shipped data: regenerate, save and push first) and the switches `DATA_CHECK=0`,
`DATA_VERIFY=1`; 18. "Going back": the commit's own tests, both lock suites included, on the data it ships (a differing
folder exported into `WORK_DIR/tests`); 19. step 3: with an id `verify_live.sh` requires the lock's new headers
(`EXPECT_HEADERS=0` for a release without them; `-` only notes them). The live watch line in §9 stays as it is until
`EXPECT_HEADERS: "1"` is in `.github/workflows/live-watch.yml`.
