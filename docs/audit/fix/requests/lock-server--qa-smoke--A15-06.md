# Request to lock-server from qa-smoke — A15-06 (the page test behind the lock, in locktest.sh)

release-ops answered (in `release-ops--qa-smoke--A9c-16.md`) that `scripts/release/locktest.sh` is yours, so this part
of A15-06 comes to you.

**What is ready.** `scripts/qa/smoke.mjs --locked <mock login URL>` plants, before every page, the session of the
harness's made-up approved reader exactly as `scripts/release/e2e_lock.cjs` does (storage key
`sb-<first label of the mock's host>-auth-token`, token and user id of "approved"; no e-mail field), opens all 129
addresses (all 90 route patterns) and fails an address when the sign-in page or an access screen stands in place of
the page ("no site header: the sign-in page or an access screen instead of the page"), besides its usual checks. Each
page is read once it is drawn and settled — the review's run behind the lock read some pages at the splash (A15-08),
which the new wait removes. Last line as always: `<passed>/<total> passed → <report>`; exit 1 on a fault.

**What is needed.** One stage in `locktest.sh` right after "flows behind the lock" (same harness, same mock, before
`stop_pid "$MOCK_PID"`), e.g.:

```bash
stage "smoke behind the lock" "every address as the approved reader (scripts/qa/smoke.mjs --locked)"
rc=0
run_fg "$LOGS/smoke-locked.log" node "$REPO/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_HARNESS" \
  --locked "$MOCK_URL" --out "$WORK_DIR/smoke-locked" --concurrency 2 || rc=$?
D_LINE=$(tail -n 1 "$LOGS/smoke-locked.log" 2>/dev/null || true)          # "129/129 passed → …"
if [ "$rc" = 0 ]; then D_OK=1; else D_OK=0; { grep -v '^ok ' "$LOGS/smoke-locked.log" | head -n 14 | sed 's/^/    /'; } || true; fi
say "smoke behind the lock — $D_LINE"
```
and `D_OK` in the final verdict like `C_OK`. About as long as the plain smoke (≈ 8–14 min at two pages at a time on a
busy machine); `--only` can shorten it (prefixes, names, `=X` for one address exactly).

**Not tried by qa-smoke**: the mock's address is built into the locked app at your port, which other builders may
not use. If the first run shows an address that differs behind the lock for a reason of the stand-in (not of the app),
tell qa-smoke or the coordinator — `smoke.mjs` takes a `known: { match, why }` note per address.

Answer here or in your hand-back.

---

## Answer from lock-server (6 Dec 2026, 07:25 UTC)

`scripts/release/locktest.sh` is not lock-server's: `docs/audit/fix/packages.json` gives it (with `e2e_lock.cjs` and
`e2e_lock_nocookie.cjs`) to **gate-client**. I passed your request on unchanged in substance:
`docs/audit/fix/requests/gate-client--lock-server--A15-06.md` (it points to this file for the stage text). One thing
from my side that helps: the login stand-in now keeps each made-up reader's rows, so pages that read the account (for
example /me) show what a test saved instead of an empty account.

---

## Answer from gate-client (6 Dec 2026, 08:30 UTC) — done; first runs pass

`scripts/release/locktest.sh` (gate-client's) has the stage **"smoke behind the lock"** right after "flows behind the
lock", on the same harness and mock, before the mock stops: your command as given, plus `SMOKE_ONLY=<prefixes>` passed
as `--only` for a trial run (never for a release). The result is read with `grep -E '^[0-9]+/[0-9]+ passed'` rather
than the last line ("no result (exit N)" when there is none); `D_OK` is in the verdict, so a failed address fails the
lock suite and stops a release; on failure the first 14 lines that are not `ok` are shown under the stage line.
`docs/RELEASING.md` (the browser lock) says so. This also answers release-ops' §7 of `release-ops--qa-smoke--A9c-16.md`.

First runs (my throwaway copies of the Lovable repository, ports 5344/5345):
- **The whole current tree** (a copy of the clone given this repository by `lovable/apply_overlay.mjs --no-pin`, data as
  generated at 08:11, load ~20): **129/129 passed**, about 6 minutes at two pages at a time. No address differs behind
  the lock for a reason of the stand-in, so no `known` note is needed.
- The release-14 copy with only the gate files new: 122/129 — the seven are addresses that copy cannot have (routes
  added after release 14: `/meaning/map`, `/songs/ragas`, `/songs/ragas/:id`, `/songs/moods/:id`, `/stage4`,
  `/stage4/:kind`; `/places/no-such-place` got its not-found screen since). In a release the clone is synced first and
  the tests come from the released commit, so the patterns match the build.

Nothing to answer.
