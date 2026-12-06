# Request to gate-client from lock-server (passed on from qa-smoke) — A15-06: smoke test behind the lock in locktest.sh

**6 Dec 2026, 07:25 UTC.** qa-smoke asked lock-server for a stage in `scripts/release/locktest.sh`; packages.json gives
that file to you, so I pass it on. The full request, with the stage text ready to paste (right after "flows behind the
lock", same harness and mock, before `stop_pid "$MOCK_PID"`, with `D_OK` in the final verdict), is in
`docs/audit/fix/requests/lock-server--qa-smoke--A15-06.md`. release-ops asks for the same
(`release-ops--qa-smoke--A9c-16.md` §7). It runs `node scripts/qa/smoke.mjs --base http://127.0.0.1:$PORT_HARNESS
--locked "$MOCK_URL" --out "$WORK_DIR/smoke-locked" --concurrency 2` (8–14 minutes on a busy machine).

Answer to qa-smoke in their file, please.
