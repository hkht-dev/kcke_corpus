#!/usr/bin/env bash
# The lock in a real browser: 71 checks with the pass cookie, 9 in a browser that drops it, ten core behaviour
# flows as an approved reader behind the lock (scripts/qa/flows.mjs --signin approved) and every address of the
# smoke test behind the lock (scripts/qa/smoke.mjs --locked; SMOKE_ONLY=<prefixes> shortens it for a trial run).
#
#   LOVABLE_DIR=<clone of the Lovable repository> scripts/release/locktest.sh
#   LOVABLE_DIR=<clone> npm run test:lock                       the same through package.json
#
# What it does: copies the working tree of the Lovable clone (tracked and new files, as they are now) into
# WORK_DIR/lovable-copy, builds that copy against a MOCK login backend (the clone itself and its .env are not
# touched), starts the mock (a fresh one for each suite), the built server bundle under harness.mjs — once normally,
# once dropping the pass cookie — and, unless DATA_ORIGIN is given, a data server over this repository's public/
# and data/stage4; runs e2e_lock.cjs and e2e_lock_nocookie.cjs; stops exactly the processes it started.
#
#   LOVABLE_DIR  required: your clone of the Lovable repository, with its dependencies installed (bun install)
#   WORK_DIR     the copy, logs and screenshots, default ${TMPDIR:-/tmp}/vani-release
#                (logs in WORK_DIR/logs, screenshots in WORK_DIR/shots — never in a repository)
#   PORT_BASE    default 4850; this script uses +1 (data server), +2 (mock login backend), +3 (harness),
#                +4 (harness that drops the pass cookie)
#   PORT_DATA, PORT_MOCK, PORT_HARNESS, PORT_NOCOOKIE   optional: one port each instead of PORT_BASE + n. The two
#                harnesses run one after the other (the first is stopped before the second starts), so PORT_NOCOOKIE
#                may be the same as PORT_HARNESS: with DATA_ORIGIN given, two ports are enough
#   DATA_ORIGIN  an address that serves /index, /corpus, /kg and /pagefind; default: the data server started here
#
# Prints a line per suite and, as its last line, "RESULT: <n> passed, 0 failed — …" or "RESULT: FAILED — …".
# Exit code 0 only when both suites pass completely. The mock is not the real login backend: see docs/RELEASING.md
# for what this does and does not prove.
set -euo pipefail
TOOL=locktest
# shellcheck source=scripts/release/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

case "${1:-}" in -h|--help) print_help "${BASH_SOURCE[0]}"; exit 0 ;; esac
[ $# = 0 ] || usage_error "locktest.sh takes no arguments; it is configured through LOVABLE_DIR, WORK_DIR, PORT_BASE and DATA_ORIGIN"
arm
STAGE="preparing"
need node bunx git curl tar
# ports given one by one win over PORT_BASE + n (setup_work sets all of them from PORT_BASE)
GIVEN_PORTS="${PORT_DATA:-}:${PORT_MOCK:-}:${PORT_HARNESS:-}:${PORT_NOCOOKIE:-}"
setup_work
IFS=: read -r p_data p_mock p_harness p_nocookie <<EOF
$GIVEN_PORTS
EOF
for p in "$p_data" "$p_mock" "$p_harness" "$p_nocookie"; do
  case "$p" in ''|*[!0-9]*) [ -z "$p" ] || usage_error "a port must be a number, got '$p'" ;; esac
done
PORT_DATA="${p_data:-$PORT_DATA}"; PORT_MOCK="${p_mock:-$PORT_MOCK}"
PORT_HARNESS="${p_harness:-$PORT_HARNESS}"; PORT_NOCOOKIE="${p_nocookie:-$PORT_NOCOOKIE}"
unset p p_data p_mock p_harness p_nocookie GIVEN_PORTS
setup_lovable
take_lock
if [ "${VANI_RELEASE_PARENT:-}" != 1 ]; then need_browser; fi     # release.sh has already checked
if [ -n "${DATA_ORIGIN:-}" ]; then need_free_ports "$PORT_MOCK" "$PORT_HARNESS" "$PORT_NOCOOKIE"; else need_free_ports "$PORT_DATA" "$PORT_MOCK" "$PORT_HARNESS" "$PORT_NOCOOKIE"; fi
MOCK_URL="http://127.0.0.1:$PORT_MOCK"

stage "copy" "the working tree of $LOVABLE_DIR → $WORK_DIR/lovable-copy"
COPY="$WORK_DIR/lovable-copy"
mkdir -p "$COPY"
find "$COPY" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
( cd "$LOVABLE_DIR" && git ls-files -c -o --exclude-standard -z \
    | while IFS= read -r -d '' f; do if [ -e "$f" ] || [ -L "$f" ]; then printf '%s\0' "$f"; fi; done \
    | tar --null -T - -cf - ) | tar -xf - -C "$COPY"
link_node_modules "$LOVABLE_DIR" "$COPY"
# The copy must reach the mock and nothing else: its .env holds test values only, other .env files are removed, and
# the same values are given to the build in its environment (the environment wins over files).
find "$COPY" -maxdepth 1 -name '.env*' ! -name '.env.example' -exec rm -f {} +
printf 'VITE_SUPABASE_URL="%s"\nVITE_SUPABASE_PUBLISHABLE_KEY="%s"\nVITE_SUPABASE_PROJECT_ID="test"\n' "$MOCK_URL" "$TEST_PUBLISHABLE_KEY" > "$COPY/.env"

stage "build" "the copy, against the mock login backend ($MOCK_URL)"
if ! run_in "$COPY" "$LOGS/locktest-build.log" env VITE_SUPABASE_URL="$MOCK_URL" VITE_SUPABASE_PUBLISHABLE_KEY="$TEST_PUBLISHABLE_KEY" VITE_SUPABASE_PROJECT_ID=test bunx vite build; then
  show_tail "$LOGS/locktest-build.log"
  die "the copy of the Lovable tree does not build (log: $LOGS/locktest-build.log)"
fi
[ -f "$COPY/.output/server/index.mjs" ] || die "the build left no .output/server/index.mjs (log: $LOGS/locktest-build.log)"
grep -rqF "127.0.0.1:$PORT_MOCK" "$COPY/.output/public" 2>/dev/null \
  || die "the built pages do not point at the mock login backend ($MOCK_URL) — not running browser tests that could reach a real backend"
# …and must not know the address of the real one (read from the clone's .env only to make sure it is absent; never printed)
REAL_URL=$(sed -n 's/^VITE_SUPABASE_URL=//p' "$LOVABLE_DIR/.env" 2>/dev/null | head -n 1 | tr -d "\"' \r" || true)
if [ -n "$REAL_URL" ] && [ "$REAL_URL" != "$MOCK_URL" ] && grep -rqF "$REAL_URL" "$COPY/.output" 2>/dev/null; then
  die "the copy was built with the address of the real login backend in it — not running browser tests against it (log: $LOGS/locktest-build.log)"
fi
unset REAL_URL
# The build that is really published (A8a-04): Lovable builds the clone with the clone's OWN .env, not with the test
# values above. Without the login service's address and key there, or with VITE_REQUIRE_ACCESS=0, the published pages
# would open with the gate off in the browser (the server would still refuse the data). Names only; no value is printed.
own_setting() { sed -n "s/^$1=//p" "$LOVABLE_DIR/.env" 2>/dev/null | head -n 1 | tr -d "\"' \r"; }
if [ -z "$(own_setting VITE_SUPABASE_URL)" ] || [ -z "$(own_setting VITE_SUPABASE_PUBLISHABLE_KEY)" ]; then
  die "the Lovable clone's own .env does not name the login service (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY): its published build would have the gate off in the browser"
fi
if [ "$(own_setting VITE_REQUIRE_ACCESS)" = "0" ]; then
  die "the Lovable clone's own .env switches the gate off (VITE_REQUIRE_ACCESS=0)"
fi
say "the clone's own settings keep the gate on in the published build (VITE_SUPABASE_URL and its key are set; VITE_REQUIRE_ACCESS is not 0)"

stage "servers" "mock login backend :$PORT_MOCK, harness :$PORT_HARNESS (later the harness without the pass cookie :$PORT_NOCOOKIE)"
ensure_data_origin
start_mock
start_harness "$LOGS/harness.log" "$COPY/.output" "$PORT_HARNESS"
HARNESS_PID=$LAST_PID

# suite <label> <log> <script> <base>: runs one browser suite; sets SUITE_LINE and SUITE_OK
suite() {
  local label="$1" log="$2" script="$3" base="$4" rc=0 line
  run_fg "$log" env MOCK="$MOCK_URL" SHOTS_DIR="$SHOTS" node "$script" "$base" || rc=$?
  line=$(grep '^RESULT:' "$log" | tail -n 1 || true)
  SUITE_LINE="${line#RESULT: }"
  if [ "$rc" = 0 ] && printf '%s\n' "$line" | grep -qE '^RESULT: [1-9][0-9]* passed, 0 failed$'; then
    SUITE_OK=1
    say "$label — $SUITE_LINE"
  else
    SUITE_OK=0
    say "$label — ${SUITE_LINE:-no result (exit $rc)}"
    { grep '^FAIL' "$log" | head -n 12 | sed 's/^/    /'; } || true
    [ -n "$line" ] || show_tail "$log" 5
    SUITE_LINE="${SUITE_LINE:-no result (exit $rc)}"
  fi
}
count() { printf '%s\n' "$1" | sed -n 's/^\([0-9][0-9]*\) passed.*/\1/p'; }

stage "browser suite" "the lock with the pass cookie (e2e_lock.cjs)"
suite "browser suite" "$LOGS/e2e_lock.log" "$HERE/e2e_lock.cjs" "http://127.0.0.1:$PORT_HARNESS"
A_OK=$SUITE_OK; A_LINE=$SUITE_LINE
# Core behaviour behind the lock (finding A11-12, runner by qa-flows): ten flows as the approved reader, through the
# pass-protected data route of the same harness and mock. The runner refuses a build that is not locked.
stage "flows behind the lock" "core behaviour tests as the approved reader (scripts/qa/flows.mjs --signin approved)"
rc=0
run_fg "$LOGS/flows-locked.log" node "$REPO/scripts/qa/flows.mjs" --base "http://127.0.0.1:$PORT_HARNESS" \
  --signin approved --mock "$MOCK_URL" --out "$WORK_DIR/flows-locked" --concurrency 2 \
  --only 2.1-hub,11.5-talks,11.6-letters,11.7-library,13.2-browse,14.4-concept,14.5-catalogue,3.2-lens,6.1-search,6.4-meaning || rc=$?
C_LINE=$(grep -E '^[0-9]+/[0-9]+ flows passed' "$LOGS/flows-locked.log" | tail -n 1 || true)
C_LINE="${C_LINE:-no result (exit $rc)}"
if [ "$rc" = 0 ]; then C_OK=1; else C_OK=0; { sed -n '/^Failures:/,$p' "$LOGS/flows-locked.log" | head -n 14 | sed 's/^/    /'; } || true; fi
say "flows behind the lock — $C_LINE"
# Every address as the approved reader (finding A15-06, runner by qa-smoke): smoke.mjs --locked plants the made-up
# reader's session before each page and fails a page that the sign-in page or an access screen stands in for.
stage "smoke behind the lock" "every address as the approved reader (scripts/qa/smoke.mjs --locked)"
rc=0
run_fg "$LOGS/smoke-locked.log" node "$REPO/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_HARNESS" \
  --locked "$MOCK_URL" --out "$WORK_DIR/smoke-locked" --concurrency 2 ${SMOKE_ONLY:+--only "$SMOKE_ONLY"} || rc=$?
D_LINE=$(grep -E '^[0-9]+/[0-9]+ passed' "$LOGS/smoke-locked.log" | tail -n 1 || true)
D_LINE="${D_LINE:-no result (exit $rc)}"
if [ "$rc" = 0 ]; then D_OK=1; else D_OK=0; { grep -v '^ok ' "$LOGS/smoke-locked.log" | head -n 14 | sed 's/^/    /'; } || true; fi
say "smoke behind the lock — $D_LINE"
# Each suite gets a mock login backend that nothing has touched: the first suite changes people in it (it approves
# the waiting reader), and what it leaves behind must never decide the second one.
stop_pid "$MOCK_PID"
start_mock
# the first harness is done: stopping it first lets the second one use the same port
stop_pid "$HARNESS_PID"
start_harness "$LOGS/harness-nocookie.log" "$COPY/.output" "$PORT_NOCOOKIE" 1
stage "browser suite without the pass cookie" "only the X-Vani-Pass header opens the data (e2e_lock_nocookie.cjs)"
suite "browser suite without the pass cookie" "$LOGS/e2e_lock_nocookie.log" "$HERE/e2e_lock_nocookie.cjs" "http://127.0.0.1:$PORT_NOCOOKIE"
B_OK=$SUITE_OK; B_LINE=$SUITE_LINE

STAGE="result"
if [ "$A_OK" = 1 ] && [ "$B_OK" = 1 ] && [ "$C_OK" = 1 ] && [ "$D_OK" = 1 ]; then
  a=$(count "$A_LINE"); b=$(count "$B_LINE")
  result "$((a + b)) passed, 0 failed — browser suite $a, without the pass cookie $b; flows behind the lock: $C_LINE; smoke behind the lock: $D_LINE (screenshots: $SHOTS)"
else
  die "browser suite: $A_LINE; without the pass cookie: $B_LINE; flows behind the lock: $C_LINE; smoke behind the lock: $D_LINE (logs: $LOGS/e2e_lock.log, $LOGS/e2e_lock_nocookie.log, $LOGS/flows-locked.log, $LOGS/smoke-locked.log; screenshots: $SHOTS)"
fi
