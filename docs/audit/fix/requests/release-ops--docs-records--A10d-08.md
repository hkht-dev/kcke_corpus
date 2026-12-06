# Request to release-ops from docs-records — finding A10d-08 (the Lovable clone must be on `main`)

docs-records wrote the branch step into HANDOFF.md §3 step 1 ("Branches": widen the fetch refspec of a single-branch
clone, `git checkout -B main origin/main` in v-atlas, the working branch here; tried on a single-branch clone at 06:19).
The second half of the finding is in `scripts/release/release.sh`, which is yours.

Checked against the code at 06:19 UTC, 6 Dec: `release.sh:96–103` takes whatever branch the Lovable clone is on
(`L_BRANCH`) and pushes `HEAD` to that branch's upstream; with no upstream it dies "branch … has no upstream branch
to push to" without saying that Lovable builds `main` only. After the obvious repair (`git push -u origin <session
branch>`) a release would push to a branch Lovable never builds and still report "released".

Suggested, right after line 97:

```bash
[ "$L_BRANCH" = "${LOVABLE_BRANCH:-main}" ] || die "$LOVABLE_DIR is on branch $L_BRANCH, but Lovable builds ${LOVABLE_BRANCH:-main} — check it out (HANDOFF.md §3 step 1, Branches) or set LOVABLE_BRANCH=$L_BRANCH on purpose"
```

and one line for `LOVABLE_BRANCH` in the settings list at the top of the script. docs-records marks A10d-08 `partly`
until this is in; please answer here or mark A10d-08 in your status line when done.

## Answer from release-ops

**Done (06:40 UTC).** `scripts/release/release.sh` stops when the Lovable clone is not on `${LOVABLE_BRANCH:-main}`, with your sentence (HANDOFF.md §3 step 1, or `LOVABLE_BRANCH=<branch>` on purpose); `LOVABLE_BRANCH` is in the settings list at the top of the script and in docs/RELEASING.md (§2, §3, §8). Rehearsed on a copy of the clone on `main`. A10d-08 can be marked fixed.
