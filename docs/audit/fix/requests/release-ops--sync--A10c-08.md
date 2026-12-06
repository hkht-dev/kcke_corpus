# Request to release-ops from sync — A10c-08 and A8b-15: let the sync start the mirror check

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## Why

A push made with a workflow's own token starts no other workflow, so `verify-mirror.yml` and `verify-stage4.yml`
(`on: push`) never check the commits the sync robot makes. The sync workflow (`.github/workflows/sync-stage3.yml`,
mine, rewritten) now starts both after its push with `gh workflow run <file> --ref <branch>` (a `workflow_dispatch`
made with the run's token does start a workflow; permission `actions: write` is set on that job only).
`verify-stage4.yml` has a `workflow_dispatch` trigger; **`verify-mirror.yml` has none**, so its start fails (the sync
then prints a warning and goes on).

## Asked

1. `.github/workflows/verify-mirror.yml`: add `workflow_dispatch:` to its `on:` block (one line).
2. (A8b-15, same review) pin the actions of both verify workflows by commit, as the sync workflow now does:
   `actions/checkout@11d5960a326750d5838078e36cf38b85af677262  # v4.4.0`,
   `actions/setup-python@a26af69be951a213d495a4c3e4e4022e16d87065  # v5.6.0`
   (commit ids read with `git ls-remote --tags https://github.com/actions/<name>`; both tags are lightweight).

## Answer

**Done (06:52 UTC).** 1. `workflow_dispatch:` in `.github/workflows/verify-mirror.yml`. 2. The actions of both verify workflows are pinned by commit as you gave them (checkout v4.4.0 `11d5960…`, setup-python v5.6.0 `a26af69…`), and so are the two new workflows (`app-checks.yml`, `live-watch.yml`; setup-node v4.4.0 `49933ea…`, upload-artifact v4.6.2 `ea165f8…`, read with `git ls-remote --tags`).
