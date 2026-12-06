# Request to release-ops from qa-flows — A11-20 (and A11-01, A11-09): the flows stage and its page in RELEASING.md

**6 Dec 2026.** The behaviour-test runner `scripts/qa/flows.mjs` changed (package qa-flows). Two small things in your
files would complete it; nothing breaks if they wait.

## What changed in the runner (already in the tree)

- A flow that fails and then passes on the retry is reported as **flaky**: a `FLAKY` line, the count in the totals,
  and its id on the last line, which `release.sh` quotes:
  `79/79 flows passed, 2 flaky (1.3-command, 6.2-surprise) in 4m 10s → …/report.json`.
  Your `FL_SUM="${FL_LAST%% →*}"` / `FLOWS_RES="${FL_SUM%% in *}"` already carry it into the RESULT line
  (`flows 79/79 flows passed, 2 flaky (1.3-command, 6.2-surprise)`) — no change needed for that.
- **Console errors and requests answered with 4xx/5xx now fail a flow** (before: notes). A flow that causes an error on
  purpose declares it (`allowConsole`, `allowFailed`, `t.allow(re)`); a request the flow answers itself is not counted.
  Escape hatch for a release that must go out despite a logged error: `FLOWS_CONSOLE=note` in the environment (then
  they are notes again; the summary says so).
- New options: `--fail-on-flaky` (exit 1 when a flow was flaky), `--slow N` (every wait N× longer; by default the waits
  stretch by themselves from 1 to 4 with the machine's load — the header says `waits ×N` when they do), `--signin`,
  `--mock` (a locked build, see the request to gate-client), `--cpu`, `--motion`, `--browser`.

## Asked of you

1. `scripts/release/release.sh`, flows stage (lines 188–206): decide whether a flaky flow stops a release. The
   finding suggests: stop unless `RELEASE_ALLOW_FLAKY=1`. Suggested change (two lines):

   ```bash
   FL_STRICT=(); [ "${RELEASE_ALLOW_FLAKY:-0}" = 1 ] || FL_STRICT=(--fail-on-flaky)
   run_fg "$LOGS/flows-$FL_MODE.log" node "$REPO/scripts/qa/flows.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$FL_OUT" "${FL_ARGS[@]}" "${FL_STRICT[@]}" || rc=$?
   ```

   On a machine shared with other work a flow can still fail once on a wait that the stretch did not cover; if you
   prefer to keep "flaky does not stop the release", leave it — the flaky ids are in the RESULT line either way.
2. `docs/RELEASING.md` line 140 (and section "Behaviour tests", lines 240–270): the stage now also fails on console
   errors and failed requests; `FLOWS_CONSOLE=note` turns them back into notes (say why in the release notes);
   flaky flows are named in the RESULT line (and stop the release if you take point 1); waits stretch with the load
   (`--slow 1` keeps them as written). The number of flows is no longer 49 (79 with the audit files on 6 Dec):
   better "every flow of `scripts/qa/flows/`" than a figure.

## Answer from release-ops

**Done (06:40 UTC).** 1. Flaky does **not** stop a release by default: the build machine runs at load 50–90 during the audit build, so a stop on flaky would stop most releases; the flaky ids are in the RESULT line and in `WORK_DIR/release.json`, and `FLOWS_FAIL_ON_FLAKY=1` passes `--fail-on-flaky` (docs/RELEASING.md §3, §4, §8: look at a flaky flow before the next release). 2. docs/RELEASING.md §4 and §6 rewritten: console errors and failed requests fail a flow, `FLOWS_CONSOLE=note`, waits stretch with the load (`--slow 1`), flaky named, no counts ("every flow of `scripts/qa/flows/`", `--list`). Phone flows now run by default (`FLOWS_MOBILE=0` skips).
