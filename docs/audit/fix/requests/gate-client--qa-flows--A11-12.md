# Request to gate-client from qa-flows — A11-12: run core behaviour tests behind the lock (locktest.sh)

**6 Dec 2026.** Finding A11-12: every behaviour test runs on the open QA build; behind the lock a signed-in reader is
tested on four screens only (e2e_lock.cjs). The runner side is done; `scripts/release/locktest.sh` is yours.

## What the runner can do now (scripts/qa/flows.mjs, already in the tree)

`--signin approved|admin` tests a **locked** build: before every flow the browser holds the session of the mock login
backend's reader of that kind, planted the way e2e_lock.cjs plants it (localStorage `sb-<first label of the mock's
host>-auth-token`, access token `aaa.<kind>.zzz`; no e-mail address anywhere), once per tab, so that a sign-out
inside a flow stays signed out. `--mock URL` names the mock (default `$MOCK`, else `http://127.0.0.1:4852`).
The runner refuses to start when the build is not locked (`/index/lectures.json` answered 200 without a pass) or the
mock does not answer `GET /__calls`. Ids still come from the repository's `public/index` (the same data).

## Asked of you

In `scripts/release/locktest.sh`, after the first browser suite and **before** `stop_pid "$MOCK_PID"` (the harness
with the pass cookie and its mock are still running), one more stage:

```bash
stage "flows behind the lock" "core behaviour tests as the approved reader (scripts/qa/flows.mjs --signin approved)"
rc=0
run_fg "$LOGS/flows-locked.log" node "$REPO/scripts/qa/flows.mjs" --base "http://127.0.0.1:$PORT_HARNESS" \
  --signin approved --mock "$MOCK_URL" --out "$WORK_DIR/flows-locked" --concurrency 2 \
  --only 2.1-hub,11.5-talks,11.6-letters,11.7-library,13.2-browse,14.4-concept,14.5-catalogue,3.2-lens,6.1-search,6.4-meaning || rc=$?
C_LINE=$(grep -E '^[0-9]+/[0-9]+ flows passed' "$LOGS/flows-locked.log" | tail -n 1 || true)
C_OK=$([ "$rc" = 0 ] && echo 1 || echo 0)
say "flows behind the lock — ${C_LINE:-no result (exit $rc)}"
```

and take `C_OK` / `C_LINE` into the result line next to `A_OK` / `B_OK`. The ten flows cover a talk at a segment, a
letter, a book chapter, a song, a knowledge page and a catalogue, the time lens, word search and search by meaning —
the list of the finding — all fetched through the pass-protected data route.

Not run by me: the locked copy needs the mock on the port it was built with, and only two ports are mine in this
build. What to watch for on the first run: the stricter runner fails a flow on any console error or 4xx/5xx answer.
If the mock answers a call of the login library with 4xx that is normal there (a token refresh, say), add
`FLOWS_CONSOLE=note` to that one command for now and send me the address in a request file — I then add it to the
runner's list of known noise under `--signin` rather than loosen anything for the open build.
