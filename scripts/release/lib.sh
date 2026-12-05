#!/usr/bin/env bash
# Shared by release.sh, locktest.sh and test_server_lock.sh — sourced, never run on its own.
# shellcheck shell=bash
#
# Nothing here names a machine. Locations come from this file's own folder and from the environment:
#   REPO         the corpus repository = two levels above this folder
#   WORK_DIR     exported sources, builds, logs, screenshots         default ${TMPDIR:-/tmp}/vani-release
#   PORT_BASE    the first of five local ports (table below)         default 4850
#   DATA_ORIGIN  where the harness reads the data files in a test    default: a scripts/qa/serve.mjs that the
#                                                                     script starts itself and stops at the end
# Rules every script here follows: `set -euo pipefail`; it starts only what it needs; it stops ONLY the processes
# it started (their process ids are kept in PIDS — nothing is ever stopped by name or by pattern); it cleans up on
# exit, also after Ctrl-C; it prints exactly one line that starts with "RESULT:"; it exits non-zero on any failure.
# Written for bash 3.2 and later (no mapfile, no associative arrays).

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO="$(cd "$HERE/../.." && pwd -P)"
TOOL="${TOOL:-release}"

# TEST VALUES ONLY — made up for the mock login backend (mock_login_backend.mjs accepts exactly this publishable
# key). Never put a real key, project id or address here: the real ones live in Lovable and nowhere else.
TEST_PUBLISHABLE_KEY="pk_test"
TEST_SERVICE_KEY="test-service-role-key-0123456789abcdef"

# The folders the site reads through the data proxy; they stay in this repository and are read by commit.
DATA_PATHS=(public/index public/corpus public/kg public/pagefind data/stage4)

PIDS=()            # process ids of everything this script started and has not stopped yet
LAST_PID=""
LOCK_DIR=""        # set while this script holds the lock on WORK_DIR
STAGE="start"
RESULT_PRINTED=0
STARTED_AT=$(date +%s)

say()    { printf '%s: %s\n' "$TOOL" "$*"; }
result() { RESULT_PRINTED=1; printf 'RESULT: %s\n' "$*"; }
die()    { result "FAILED — $*"; exit 1; }
usage_error() { result "FAILED — $* (try --help)"; exit 2; }
clock()  { local s=$(( $(date +%s) - STARTED_AT )); printf '%d:%02d' $((s / 60)) $((s % 60)); }
stage()  { STAGE="$1"; say "[$(clock)] $1${2:+ — $2}"; }
elapsed() { local s=$(( $(date +%s) - STARTED_AT )); printf '%d min %02d s' $((s / 60)) $((s % 60)); }
show_tail() { tail -n "${2:-15}" "$1" 2>/dev/null | sed 's/^/    /' || true; }
# print the leading comment block of a script as its help text (so the two can never disagree)
print_help() { sed -n '2,/^[^#]/p' "$1" | sed -n 's/^# \{0,1\}//p'; }

need() { local c; for c in "$@"; do command -v "$c" >/dev/null 2>&1 || die "'$c' is not installed — see docs/RELEASING.md, Prerequisites"; done; }
need_browser() {
  local why
  why=$( (cd "$HERE" && node -e 'require("playwright").chromium.launch().then((b) => b.close()).catch((e) => { console.log(String(e && e.message || e).split("\n")[0]); process.exit(1); })') 2>&1 | tail -n 1 ) \
    || die "Playwright cannot start Chromium (${why:-no message}) — see docs/RELEASING.md, Prerequisites"
}

# curl for our own local servers: quiet, and never through a proxy
lcurl() { curl -s --noproxy 127.0.0.1,localhost "$@"; }

# ---- settings ------------------------------------------------------------------------------------------------
physical() {     # the absolute, physical path of a folder that may not exist yet (nothing is created)
  local p="$1" rest="" name
  case "$p" in /*) ;; *) p="$PWD/$p" ;; esac
  while [ ! -d "$p" ]; do
    name=$(basename "$p")
    case "$name" in .|..) return 1 ;; esac
    rest="/$name$rest"; p=$(dirname "$p")
  done
  printf '%s%s\n' "$(cd "$p" && pwd -P)" "$rest"
}
setup_work() {   # WORK_DIR, LOGS, SHOTS and the five ports
  WORK_DIR="${WORK_DIR:-${TMPDIR:-/tmp}/vani-release}"
  WORK_DIR=$(physical "$WORK_DIR") || usage_error "WORK_DIR must be a plain path"
  WORK_DIR="${WORK_DIR%/}"
  case "$WORK_DIR/" in "$REPO"/*) die "WORK_DIR ($WORK_DIR) is inside the repository — logs, builds and screenshots must stay outside it" ;; esac
  if [ -n "${LOVABLE_DIR:-}" ] && [ -d "$LOVABLE_DIR" ]; then
    case "$WORK_DIR/" in "$(cd "$LOVABLE_DIR" && pwd -P)"/*) die "WORK_DIR ($WORK_DIR) is inside the Lovable clone — choose a folder outside both repositories" ;; esac
  fi
  mkdir -p "$WORK_DIR" || die "cannot create WORK_DIR $WORK_DIR"
  LOGS="$WORK_DIR/logs"; SHOTS="$WORK_DIR/shots"
  mkdir -p "$LOGS" "$SHOTS"
  PORT_BASE="${PORT_BASE:-4850}"
  case "$PORT_BASE" in ''|*[!0-9]*) usage_error "PORT_BASE must be a number, got '$PORT_BASE'" ;; esac
  { [ "$PORT_BASE" -ge 1024 ] && [ "$PORT_BASE" -le 65530 ]; } || usage_error "PORT_BASE must be between 1024 and 65530"
  PORT_QA=$((PORT_BASE))            # release.sh: the release build next to the data (smoke test; default data origin)
  PORT_DATA=$((PORT_BASE + 1))      # locktest.sh / test_server_lock.sh on their own: data server, when DATA_ORIGIN is not given
  PORT_MOCK=$((PORT_BASE + 2))      # mock login backend
  PORT_HARNESS=$((PORT_BASE + 3))   # the server bundle under the harness
  PORT_NOCOOKIE=$((PORT_BASE + 4))  # the same bundle behind a harness that drops the pass cookie
}
setup_lovable() {   # LOVABLE_DIR: the clone of the Lovable repository (required)
  [ -n "${LOVABLE_DIR:-}" ] || usage_error "LOVABLE_DIR is not set — give the path of your clone of the Lovable repository, e.g. LOVABLE_DIR=../v-atlas"
  [ -d "$LOVABLE_DIR" ] || usage_error "LOVABLE_DIR ($LOVABLE_DIR) is not a folder"
  LOVABLE_DIR="$(cd "$LOVABLE_DIR" && pwd -P)"
  [ "$(git -C "$LOVABLE_DIR" rev-parse --show-toplevel 2>/dev/null || true)" = "$LOVABLE_DIR" ] || die "$LOVABLE_DIR is not the top folder of a git clone"
  grep -q '"@tanstack/react-start"' "$LOVABLE_DIR/package.json" 2>/dev/null || die "$LOVABLE_DIR does not look like the Lovable (TanStack Start) repository"
  [ -d "$LOVABLE_DIR/node_modules" ] || die "$LOVABLE_DIR has no node_modules — run 'bun install' there first"
  case "$LOVABLE_DIR/" in "$REPO"/*) die "LOVABLE_DIR must be a separate clone, outside this repository" ;; esac
}

link_node_modules() {   # link_node_modules <folder that has node_modules> <folder that needs it>
  # Every package becomes a link, but the node_modules folder itself belongs to the destination. The caches and
  # locks that build tools keep inside it (node_modules/.vite and the like) then stay in WORK_DIR: the source folder
  # is not written to, and a build that runs there at the same time is not disturbed.
  local src="$1/node_modules" dst="$2/node_modules" e
  rm -rf "$dst"
  mkdir -p "$dst"
  for e in "$src"/* "$src"/.bin; do
    if [ -e "$e" ]; then ln -s "$e" "$dst/"; fi
  done
}

# ---- one run at a time per WORK_DIR ---------------------------------------------------------------------------
take_lock() {
  [ "${VANI_RELEASE_PARENT:-}" = 1 ] && return 0          # called by release.sh, which holds the lock
  local dir="$WORK_DIR/lock" other
  if ! mkdir "$dir" 2>/dev/null; then
    other=$(cat "$dir/pid" 2>/dev/null || true)
    if [ -n "$other" ] && kill -0 "$other" 2>/dev/null; then
      die "another run is using $WORK_DIR (process $other) — wait for it, or give this run its own WORK_DIR and PORT_BASE (if that process is not a release, remove $dir)"
    fi
    rm -rf "$dir"                                          # left behind by a run that was killed
    mkdir "$dir" || die "cannot take the lock $dir"
    say "note: an earlier run in $WORK_DIR was killed before it could clean up — if a port is reported busy below, it is most likely one of its servers"
  fi
  echo $$ > "$dir/pid"
  LOCK_DIR="$dir"
}

# ---- processes: start, remember, stop ---------------------------------------------------------------------------
forget() {
  local keep=() p
  for p in ${PIDS[@]+"${PIDS[@]}"}; do [ "$p" = "$1" ] || keep+=("$p"); done
  PIDS=(${keep[@]+"${keep[@]}"})
}
start_bg() {   # start_bg <log> <command…>   a server of ours, in the background; LAST_PID is its process id
  local log="$1"; shift
  "$@" >"$log" 2>&1 &
  LAST_PID=$!
  PIDS+=("$LAST_PID")
}
run_fg() {     # run_fg <log> <command…>     a step we wait for; a signal interrupts the wait and cleanup ends the step
  local log="$1" rc=0 p; shift
  "$@" >"$log" 2>&1 &
  p=$!
  PIDS+=("$p")
  wait "$p" || rc=$?
  forget "$p"
  step_ended "$rc"
  return "$rc"
}
run_in() {     # run_in <folder> <log> <command…>   the same, with the command started inside <folder>
  local dir="$1" log="$2" rc=0 p; shift 2
  ( cd "$dir" && exec "$@" ) >"$log" 2>&1 &
  p=$!
  PIDS+=("$p")
  wait "$p" || rc=$?
  forget "$p"
  step_ended "$rc"
  return "$rc"
}
step_ended() { # what the exit status of a step says about how it ended
  case "$1" in
    129|130|143) exit "$1" ;;   # the step itself was interrupted (Ctrl-C reaches it as well as this script): the run is over
    137) say "note: this step was killed (signal 9) — is the machine out of memory?" ;;
  esac
}
stop_pid() {   # end one process of ours: TERM, up to 8 s to finish, then KILL
  local p="$1" i=0
  if kill -0 "$p" 2>/dev/null; then
    kill "$p" 2>/dev/null || true
    while kill -0 "$p" 2>/dev/null && [ "$i" -lt 80 ]; do sleep 0.1; i=$((i + 1)); done
    if kill -0 "$p" 2>/dev/null; then kill -9 "$p" 2>/dev/null || true; fi
  fi
  wait "$p" 2>/dev/null || true
  forget "$p"
}
stop_all() {
  local p
  for p in ${PIDS[@]+"${PIDS[@]}"}; do stop_pid "$p"; done
  PIDS=()
}

port_in_use() { local rc=0; lcurl -o /dev/null --max-time 2 "http://127.0.0.1:$1/" || rc=$?; [ "$rc" != 7 ]; }
need_free_ports() {
  local p
  for p in "$@"; do
    port_in_use "$p" && die "port $p is already in use — stop whatever listens there ('lsof -nP -iTCP:$p -sTCP:LISTEN' shows it), or choose another PORT_BASE (this run needs $*)"
  done
  return 0
}
wait_http() {  # wait_http <what> <pid> <url> <log>   until OUR process answers; fails if it died or stays silent
  local what="$1" pid="$2" url="$3" log="$4" i=0
  while [ "$i" -lt 60 ]; do
    kill -0 "$pid" 2>/dev/null || die "$what did not start: $(tail -n 2 "$log" 2>/dev/null | tr '\n' ' ')(log: $log)"
    if lcurl -o /dev/null --max-time 10 "$url"; then
      sleep 0.2
      kill -0 "$pid" 2>/dev/null || die "$what stopped right after starting — is its port used by something else? (log: $log)"
      return 0
    fi
    sleep 0.5; i=$((i + 1))
  done
  die "$what did not answer on $url within 30 s (log: $log)"
}

# ---- the test servers ---------------------------------------------------------------------------------------------
ensure_data_origin() {   # sets DATA_ORIGIN; starts our own data server unless one was given
  if [ -n "${DATA_ORIGIN:-}" ]; then
    DATA_ORIGIN="${DATA_ORIGIN%/}"
  else
    mkdir -p "$WORK_DIR/empty"
    start_bg "$LOGS/data-server.log" node "$REPO/scripts/qa/serve.mjs" --dist "$WORK_DIR/empty" --port "$PORT_DATA"
    wait_http "the data server" "$LAST_PID" "http://127.0.0.1:$PORT_DATA/index/manifest.json" "$LOGS/data-server.log"
    DATA_ORIGIN="http://127.0.0.1:$PORT_DATA"
  fi
  local code
  code=$(lcurl -o /dev/null -w '%{http_code}' --max-time 20 "$DATA_ORIGIN/index/manifest.json" || true)
  [ "$code" = 200 ] || die "the data origin $DATA_ORIGIN does not serve /index/manifest.json (HTTP ${code:-none}) — are the data folders of this repository in place?"
}
start_mock() {   # a mock login backend of our own, freshly started: never one that other tests have used. MOCK_PID is its process id
  start_bg "$LOGS/mock.log" node "$HERE/mock_login_backend.mjs" "$PORT_MOCK"
  MOCK_PID=$LAST_PID
  wait_http "the mock login backend" "$MOCK_PID" "http://127.0.0.1:$PORT_MOCK/__calls" "$LOGS/mock.log"
}
start_harness() {   # start_harness <log> <path to .output> <port> [1 = drop the pass cookie]
  local log="$1" out="$2" port="$3" strip="${4:-0}"
  # Only test values reach the bundle; settings a developer may have in the shell are taken away, so that the test
  # is the same on every machine and no real token is ever handed to a test server.
  start_bg "$log" env -u VANI_REQUIRE_ACCESS -u VANI_ACCESS_SECRET -u GITHUB_DATA_TOKEN -u DATA_REPO -u DATA_REF -u DATA_ORIGIN_STAGE4 \
    SUPABASE_URL="http://127.0.0.1:$PORT_MOCK" SUPABASE_PUBLISHABLE_KEY="$TEST_PUBLISHABLE_KEY" SUPABASE_SERVICE_ROLE_KEY="$TEST_SERVICE_KEY" \
    DATA_ORIGIN="$DATA_ORIGIN" STRIP_COOKIES="$strip" node "$HERE/harness.mjs" "$out" "$port"
  wait_http "the harness on port $port" "$LAST_PID" "http://127.0.0.1:$port/api/access/session" "$log"
}

# ---- leaving ------------------------------------------------------------------------------------------------------
finish() {
  local rc=$?
  set +e
  trap - EXIT INT TERM HUP
  stop_all
  if declare -F cleanup_extra >/dev/null; then cleanup_extra; fi
  [ -n "$LOCK_DIR" ] && rm -rf "$LOCK_DIR"
  if [ "$RESULT_PRINTED" = 0 ]; then           # a command failed under `set -e`, or a signal arrived
    [ "$rc" = 0 ] && rc=1
    printf 'RESULT: FAILED — stopped during "%s" (exit %s)%s\n' "$STAGE" "$rc" "${LOGS:+; logs: $LOGS}"
  fi
  exit "$rc"
}
arm() {   # install the exit handler; from here on everything this script starts is stopped when it leaves
  trap finish EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
}
