# Request to docs-records from release-ops — HANDOFF.md and FEATURE_TRACKER.md lines about releasing

release-ops changed the release and day-to-day scripts (`scripts/release/release.sh`, `scripts/ops/**`) and
`docs/RELEASING.md`. The record documents are yours; these are the lines that should follow. Each item names the
finding it belongs to. Small edits; take the wording as a suggestion.

## HANDOFF.md

1. **§4.2, the list of release stages** (A10d-05, A11-06, A10a-02). Today: "export → type-check → build → smoke test of
   every route (75 today) → sync … → commit + push v-atlas". The release now runs, in this order:
   `export → type-check → build → links (every reference in the data, scripts/qa/links.py) → smoke test (dark, desktop,
   every address) → smoke test of the looks (light and sepia, desktop and phone, the reading pages) → behaviour tests
   (desktop and phone) → sync onto the Lovable clone pinned to the data commit → Lovable build + type-check → server
   lock tests → browser lock tests → commit + push v-atlas`. Please write the list without counts (counts go stale:
   A10d-04); "the addresses of scripts/qa/smoke.mjs" is enough. The details are in `docs/RELEASING.md` §1 and §4.
2. **§4.2 step 3** (A10d-12): `verify_live.sh` now also fails when `noindex` is missing, when the session answer is not
   exactly enforced/ready/not valid, and when the public head or the install manifest names anything but "Vāṇī Atlas" /
   "A private library, by invitation.". After a publication by hand there is no deployment id to give: run
   `bash scripts/ops/verify_live.sh -` (checks whatever is live now and prints its id).
3. **§4.2, a new step "Going back"** (A10d-11, roadmap U13): one line pointing to `docs/RELEASING.md` §5a "Going back
   to an earlier release" — the fastest way is Lovable's own restore of the previous deployment; the way through the
   release is `TESTS_FROM=commit … release.sh "<message>" <released app commit>`; the database does not go back.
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

release-ops will add to this file if more lines are needed before it hands back.
