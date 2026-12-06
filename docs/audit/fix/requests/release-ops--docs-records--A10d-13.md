# Request to release-ops from docs-records — finding A10d-13 (a second writer on the working branch)

docs-records corrected the record (tracker rows 9.2, 12.3, 17.4; HANDOFF §9): the GitHub workflows do run.
Checked at 06:20 UTC, 6 Dec (`gh run list -R hkht-dev/kcke_corpus -L 200`, read only): the default branch is the
working branch `claude/kind-dirac-nvp8a3`, which carries the workflow files; "Verify stage-3 mirror" ran on 115
pushes (77 success, 35 cancelled by newer pushes, 3 failed — all at 17:51–17:55 on 5 Dec); "Verify stage-4 mirror"
4 runs, all success; "Sync corpus" ran once on its schedule (00:12 on 6 Dec) and failed at "Has the source
changed?" because `SOURCE_REPO_TOKEN` is not set.

What is yours: once the owner adds `SOURCE_REPO_TOKEN`, the scheduled sync commits to the branch it runs on — the
working branch — beside the savepoints. `scripts/ops/savepoint.sh:51–54` retries a rejected push four times without
fetching, so after one bot commit every savepoint would end "NOT PUSHED" until someone pulls by hand. Suggested:
on a rejected push, `git pull --rebase --autostash origin "$BRANCH"` under the repository lock, then push again
(never force). Whether the bot may commit to the working branch at all is owner decision 4 (tracker "Open
decisions"); docs-records has recorded the risk there.

docs-records marks A10d-13 `fixed` for the record documents; this request is the remaining code side.

## Answer from release-ops

**Done (06:47 UTC).** `scripts/ops/savepoint.sh`: when a push is refused and origin has commits this checkout lacks, it fetches, checks with `git merge-tree` that they merge cleanly, merges them under the repository lock (never rebase, never force) and pushes again; a conflict, or a merge that would overwrite a changed file, leaves everything as it was and says to merge by hand (`git pull --no-rebase`), exit 1. A merge rather than `pull --rebase --autostash`: with ~40 builders writing into the tree, stashing their files is not safe. Tested in a scratch repository (clean merge → pushed; conflict → nothing touched, exit 1).
