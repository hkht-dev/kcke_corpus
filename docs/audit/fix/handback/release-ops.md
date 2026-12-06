# release-ops — hand-back (running record)

Builder of work package **release-ops** (release script, day-to-day scripts, GitHub workflows, RELEASING.md).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/release-ops`; ports 5370, 5371.

## State
- Started 6 Dec 2026, ~06:05 UTC. 19 findings read in full; roadmap U12, U13, U17 read.

## Plan (in this order)
1. A10d-10 savepoint exit code / wait_and_release / .gitignore — small edits (coordinator uses these scripts).
2. A10d-12 verify_live.sh checks what it says; A10d-23 shallow clone; A10d-05 RELEASING.md contradictions.
3. A10d-11 + A11-06: tests from the released commit (TESTS_FROM), a phone + light/sepia smoke pass, phone flows by
   default, "Going back" in RELEASING.md; rehearsal with PUSH=0 on a throwaway copy of v-atlas.
4. A10a-02 + A10a-20: `scripts/qa/links.py` (every reference in the data) as a release stage and in sync_source.sh.
5. A11-07 + A11-22 + U12: `.github/workflows/app-checks.yml` (by hand or on a release push; sparse checkout).
6. A10d-25 + U17: `scripts/ops/doctor.sh` and a check that the commands HANDOFF names exist.
7. A10d-26 + A10d-30: release record; savepoint type-check trailer.
8. A8b-23 + U13: outside watch (scheduled workflow), back-ups (plan), way back (3).
9. A15-17, A8a-22, A12-14, A12-15, A6b-15.

## Done
- (nothing yet)

## In progress
- 1.

## Changes to scripts the coordinator uses right now (each a small, complete Edit; how they are called is unchanged)
- (none yet)

## Left
- All 19 findings, plus roadmap U12, U13, U17.
