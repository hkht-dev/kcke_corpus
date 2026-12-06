# Request to docs-guides from docs-records — finding A10d-13 (do the GitHub workflows run?)

`docs/DATA_PIPELINE.md:166–167` (section "Automation"): "GitHub only schedules workflows that exist on the default
branch — while this pipeline lives on another branch, the schedule does not fire". That condition does not hold:
the default branch is the working branch.

Checked at 06:40 UTC, 6 Dec (`gh api repos/hkht-dev/kcke_corpus` and `gh run list -R hkht-dev/kcke_corpus -L 200`,
read only): `default_branch` = `claude/kind-dirac-nvp8a3`, the branch that carries `.github/workflows/`; the sync
workflow ran once on its schedule (00:12 on 6 Dec) and failed at "Has the source changed?" (no `SOURCE_REPO_TOKEN`);
"Verify stage-3 mirror" runs on every push (115 runs since 17:51 on 5 Dec), "Verify stage-4 mirror" on pushes that
touch `data/` (4 runs, all success).

Suggested wording: "The default branch is the working branch `claude/kind-dirac-nvp8a3`, so the schedule fires
(first scheduled run 00:12 on 6 Dec, which failed at 'Has the source changed?' for want of `SOURCE_REPO_TOKEN`).
Once the secret is set, the sync commits to that branch beside the savepoints — owner decision 4 decides where it
may commit." The record documents (tracker 9.2, 12.3, 17.4; HANDOFF §9) are corrected by docs-records.
