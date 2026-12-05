#!/usr/bin/env bash
# Release Vāṇī Atlas: build and test a PUSHED commit of this repository, put it on the clone of the Lovable
# repository, test the lock on that build, then commit and push the clone. What is tested is what is shipped: the
# app comes from the commit, never from the working folder. Publishing in Lovable is a separate step afterwards.
#
#   LOVABLE_DIR=<clone of the Lovable repository> scripts/release/release.sh "<commit message>" [<commit>]
#   LOVABLE_DIR=<clone> PUSH=0 scripts/release/release.sh [<commit>]       rehearsal: every stage, no commit, no push
#   LOVABLE_DIR=<clone> npm run release -- "<commit message>"              the same through package.json
#   scripts/release/release.sh --help
#
#   <commit>     a commit of this repository that is on the pushed branch; default: the head of that branch
#
#   LOVABLE_DIR  required: your clone of the Lovable repository, with its dependencies installed (bun install)
#   UPSTREAM     the pushed branch of this repository, default: the upstream of the current branch (e.g. origin/main).
#                It is read as your last fetch or push left it; nothing is fetched.
#   WORK_DIR     exported sources, builds, logs, screenshots; default ${TMPDIR:-/tmp}/vani-release (never a repository)
#   PORT_BASE    default 4850; five local ports are used: +0 the built app next to the data (smoke test),
#                +2 mock login backend, +3 and +4 the server bundle under the test harness (+1: the data server of
#                locktest.sh and test_server_lock.sh when they run on their own)
#   DATA_ORIGIN  where the harness reads the data files during the lock tests; default: the server on PORT_BASE+0,
#                which serves this repository's public/ and data/stage4
#   PUSH         1 (default): commit and push the Lovable clone when every stage has passed.
#                0: stop BEFORE the commit and leave the clone as the sync made it, for you to look at.
#   COMMIT_TRAILER  optional extra lines for the end of the commit message (e.g. Co-Authored-By: …)
#
# Stages, in order — the release stops at the first one that fails:
#   export          the commit, without the data folders, into WORK_DIR/src
#   typecheck       tsc on the export
#   build           production build of the export
#   smoke           every address of the app in a real browser (scripts/qa/smoke.mjs)
#   sync            git pull --ff-only in the Lovable clone, then lovable/apply_overlay.sh pinned to the data commit
#   lovable build   bunx vite build in the clone, then bunx tsc --noEmit
#   server lock     test_server_lock.sh on the clone's server bundle
#   browser lock    locktest.sh: both browser suites on a copy of the clone built against the mock login backend
#   commit + push   only with PUSH=1; a normal push, never forced
# With PUSH=1, when the sync changes nothing and the clone has nothing left to push, the release ends after "sync":
# that app is already released. PUSH=0 always runs every stage.
#
# The last line of output starts with "RESULT:". Exit code 0 = everything passed (and, with PUSH=1, was pushed).
# Everything else — what each stage proves, publishing, troubleshooting — is in docs/RELEASING.md.
set -euo pipefail
TOOL=release
# shellcheck source=scripts/release/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

case "${1:-}" in -h|--help) print_help "${BASH_SOURCE[0]}"; exit 0 ;; esac
PUSH="${PUSH:-1}"
case "$PUSH" in 0|1) ;; *) usage_error "PUSH must be 1 (commit and push) or 0 (stop before the commit), got '$PUSH'" ;; esac
if [ "$PUSH" = 1 ]; then
  MSG="${1:-}"; COMMIT_ARG="${2:-}"
  [ -n "$MSG" ] || usage_error "give the commit message for the Lovable repository as the first argument (or run a rehearsal with PUSH=0)"
  [ $# -le 2 ] || usage_error "too many arguments"
else
  # a rehearsal makes no commit: the message may be left out —  release.sh [<commit>]  or  release.sh "<message>" [<commit>]
  if [ $# -ge 2 ]; then MSG="$1"; COMMIT_ARG="$2"; else MSG=""; COMMIT_ARG="${1:-}"; fi
  [ $# -le 2 ] || usage_error "too many arguments"
fi
USER_DATA_ORIGIN="${DATA_ORIGIN:-}"

arm
STAGE="preparing"
need node git curl tar bun bunx
setup_work
setup_lovable
take_lock
export GIT_OPTIONAL_LOCKS=0     # this script only reads the corpus repository: git must not even refresh its index

# ---- what is being released -------------------------------------------------------------------------------------
git -C "$REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "$REPO is not a git repository"
[ -x "$REPO/node_modules/.bin/tsc" ] && [ -x "$REPO/node_modules/.bin/vite" ] || die "$REPO has no installed dependencies — run 'npm install' there first"
UPSTREAM="${UPSTREAM:-$(git -C "$REPO" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)}"
[ -n "$UPSTREAM" ] || die "the current branch of $REPO has no upstream branch — push it, or name the pushed branch with UPSTREAM=<remote>/<branch>"
git -C "$REPO" rev-parse --verify --quiet "$UPSTREAM^{commit}" >/dev/null || die "the pushed branch '$UPSTREAM' does not exist in $REPO"
if [ -z "$COMMIT_ARG" ] && [ "$PUSH" = 0 ] && [ $# = 1 ] && ! git -C "$REPO" rev-parse --verify --quiet "$1^{commit}" >/dev/null; then MSG="$1"; fi
if [ "$PUSH" = 0 ] && [ $# = 1 ] && git -C "$REPO" rev-parse --verify --quiet "$1^{commit}" >/dev/null; then COMMIT_ARG="$1"; else if [ "$PUSH" = 0 ] && [ $# = 1 ]; then COMMIT_ARG=""; fi; fi
COMMIT=$(git -C "$REPO" rev-parse --verify --quiet "${COMMIT_ARG:-$UPSTREAM}^{commit}" || true)
[ -n "$COMMIT" ] || die "'$COMMIT_ARG' is not a commit of $REPO"
git -C "$REPO" merge-base --is-ancestor "$COMMIT" "$UPSTREAM" || die "commit ${COMMIT:0:12} is not on the pushed branch $UPSTREAM — push it first (a release is made from pushed commits only)"
DATA=$(git -C "$REPO" log -1 --format=%H "$COMMIT" -- "${DATA_PATHS[@]}")
[ -n "$DATA" ] || die "no commit up to ${COMMIT:0:12} touches the data folders (${DATA_PATHS[*]})"
SLUG=$(git -C "$REPO" remote get-url "${UPSTREAM%%/*}" 2>/dev/null | sed -E 's#^.*[:/]([^/:]+/[^/]+)$#\1#; s#\.git$##' || true)
[ -n "$SLUG" ] || SLUG=$(basename "$REPO")
say "app commit ${COMMIT:0:12} of $UPSTREAM, data commit ${DATA:0:12}; Lovable clone $LOVABLE_DIR; PUSH=$PUSH; work folder $WORK_DIR"
AHEAD=$(git -C "$REPO" rev-list --count "$COMMIT..HEAD" 2>/dev/null || echo 0)
if [ "$AHEAD" != 0 ]; then say "note: the working folder is $AHEAD commit(s) ahead of ${COMMIT:0:12} — those, and anything uncommitted, are NOT in this release"; fi
if ! git -C "$REPO" diff --quiet "$DATA" -- "${DATA_PATHS[@]}" 2>/dev/null; then
  say "note: the data files in the working folder differ from the data commit ${DATA:0:12}. The tests below read the working folder; the release will read the commit."
fi

need_browser
need_free_ports "$PORT_QA" "$PORT_MOCK" "$PORT_HARNESS" "$PORT_NOCOOKIE"
if [ -n "$USER_DATA_ORIGIN" ]; then ensure_data_origin; fi     # fail now, not after the build, when it is wrong

# ---- 1. export ----------------------------------------------------------------------------------------------------
stage "export" "commit ${COMMIT:0:12} without the data folders → $WORK_DIR/src"
REL="$WORK_DIR/src"; DIST="$WORK_DIR/dist"
rm -rf "$REL" "$DIST" "$WORK_DIR/smoke"
mkdir -p "$REL"
# Everything the commit holds EXCEPT the data folders (which stay in this repository and are far too large to copy):
# whatever the build configuration imports is therefore in the export, wherever it lives.
EXPORT=()
while IFS= read -r -d '' p; do
  case "$p" in public|data) ;; *) EXPORT+=("$p") ;; esac
done < <(git -C "$REPO" ls-tree -z --name-only "$COMMIT")
while IFS= read -r -d '' p; do
  case " ${DATA_PATHS[*]} " in *" $p "*) ;; *) EXPORT+=("$p") ;; esac
done < <(git -C "$REPO" ls-tree -z --name-only "$COMMIT" public/ data/)
git -C "$REPO" archive "$COMMIT" -- "${EXPORT[@]}" | tar -x -C "$REL"
[ -f "$REL/package.json" ] && [ -d "$REL/src" ] && [ -f "$REL/lovable/apply_overlay.sh" ] || die "the export of ${COMMIT:0:12} is incomplete (package.json, src/ or lovable/apply_overlay.sh is missing)"
ln -s "$REPO/node_modules" "$REL/node_modules"

# ---- 2. typecheck -----------------------------------------------------------------------------------------------
stage "typecheck" "tsc on the export"
if ! run_in "$REL" "$LOGS/tsc.log" "$REL/node_modules/.bin/tsc" --noEmit -p .; then
  show_tail "$LOGS/tsc.log"
  die "commit ${COMMIT:0:12} does not type-check (log: $LOGS/tsc.log)"
fi

# ---- 3. build -----------------------------------------------------------------------------------------------------
stage "build" "production build of the export → $WORK_DIR/dist"
if ! run_in "$REL" "$LOGS/build.log" env BUILD_COPY_PUBLIC=0 PRERENDER=0 "$REL/node_modules/.bin/vite" build --outDir "$DIST" --emptyOutDir; then
  show_tail "$LOGS/build.log"
  die "commit ${COMMIT:0:12} does not build (log: $LOGS/build.log). If a file is reported missing, check that it is committed and pushed: the build sees the commit, not your working folder"
fi
[ -f "$DIST/index.html" ] || die "the build left no index.html in $DIST (log: $LOGS/build.log)"

# ---- 4. smoke -----------------------------------------------------------------------------------------------------
stage "smoke" "every address of the app in a browser, on port $PORT_QA"
start_bg "$LOGS/qa-server.log" node "$REPO/scripts/qa/serve.mjs" --dist "$DIST" --port "$PORT_QA"
QA_PID=$LAST_PID
wait_http "the server for the smoke test" "$QA_PID" "http://127.0.0.1:$PORT_QA/" "$LOGS/qa-server.log"
rc=0
run_fg "$LOGS/smoke.log" node "$REPO/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_QA" --concurrency "${SMOKE_CONCURRENCY:-3}" --out "$WORK_DIR/smoke" || rc=$?
LAST=$(tail -n 1 "$LOGS/smoke.log" 2>/dev/null || true)
OKS="${LAST%%/*}"; REST="${LAST#*/}"; ALL="${REST%% *}"
case "$OKS$ALL" in ''|*[!0-9]*) OKS=0; ALL=-1 ;; esac
if [ "$rc" != 0 ] || [ "$OKS" != "$ALL" ] || [ "$ALL" -lt 1 ] || [ "${REST#* }" = "$REST" ]; then
  { grep -v '^ok ' "$LOGS/smoke.log" | head -n 30 | sed 's/^/    /'; } || true
  die "the smoke test failed: ${LAST:-no result} (log: $LOGS/smoke.log, report: $WORK_DIR/smoke/report.json)"
fi
say "smoke — $OKS/$ALL addresses passed"
if [ -n "$USER_DATA_ORIGIN" ]; then
  stop_pid "$QA_PID"                              # the lock tests read their data elsewhere: this server is done
else
  DATA_ORIGIN="http://127.0.0.1:$PORT_QA"         # it serves public/ and data/stage4: the data origin of the lock tests
fi
export DATA_ORIGIN

# ---- 5. sync ------------------------------------------------------------------------------------------------------
stage "sync" "the export → $LOVABLE_DIR, pinned to data commit ${DATA:0:12}"
L_BRANCH=$(git -C "$LOVABLE_DIR" symbolic-ref --quiet --short HEAD || true)
[ -n "$L_BRANCH" ] || die "$LOVABLE_DIR is not on a branch (detached HEAD) — check out the branch Lovable publishes from"
L_REMOTE=$(git -C "$LOVABLE_DIR" config --get "branch.$L_BRANCH.remote" || true)
L_UPSTREAM=$(git -C "$LOVABLE_DIR" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)
if [ -n "$L_UPSTREAM" ]; then
  # Lovable's own commits first; only ever fast-forward (never rebase or force-push in that repository)
  if ! git -C "$LOVABLE_DIR" pull -q --ff-only >"$LOGS/pull.log" 2>&1; then
    show_tail "$LOGS/pull.log" 6
    die "could not fast-forward $LOVABLE_DIR to $L_UPSTREAM — look at 'git status' there and resolve it by hand (log: $LOGS/pull.log)"
  fi
elif [ "$PUSH" = 1 ]; then
  die "branch $L_BRANCH of $LOVABLE_DIR has no upstream branch to push to"
else
  say "note: branch $L_BRANCH of the Lovable clone has no upstream — nothing to pull"
fi
if ! run_fg "$LOGS/sync.log" bash "$REL/lovable/apply_overlay.sh" "$LOVABLE_DIR" --data-ref "$DATA"; then
  show_tail "$LOGS/sync.log"
  die "lovable/apply_overlay.sh stopped (log: $LOGS/sync.log)"
fi
{ grep -vE '^  [MAD] ' "$LOGS/sync.log" | tail -n 8 | sed 's/^/    /'; } || true
CHANGED=$(git -C "$LOVABLE_DIR" status --porcelain | wc -l | tr -d ' ')
UNPUSHED=0
if [ -n "$L_UPSTREAM" ]; then UNPUSHED=$(git -C "$LOVABLE_DIR" rev-list --count "$L_UPSTREAM..HEAD"); fi
say "sync — $CHANGED file(s) changed in the Lovable clone${UNPUSHED:+, $UNPUSHED commit(s) there not pushed yet}"
if [ "$PUSH" = 1 ] && [ "$CHANGED" = 0 ] && [ "$UNPUSHED" = 0 ]; then
  STAGE="result"
  result "nothing to release — $LOVABLE_DIR already holds app ${COMMIT:0:12} with data ${DATA:0:12}, and it is pushed ($(elapsed))"
  exit 0
fi

# ---- 6. the Lovable build ---------------------------------------------------------------------------------------
stage "lovable build" "bunx vite build in $LOVABLE_DIR"
touch "$WORK_DIR/build-started"
if ! run_in "$LOVABLE_DIR" "$LOGS/lovable-build.log" bunx vite build; then
  show_tail "$LOGS/lovable-build.log"
  die "the Lovable clone does not build (log: $LOGS/lovable-build.log)"
fi
[ "$LOVABLE_DIR/.output/server/index.mjs" -nt "$WORK_DIR/build-started" ] || die "the build did not write a new .output/server/index.mjs in $LOVABLE_DIR (log: $LOGS/lovable-build.log)"
stage "lovable typecheck" "bunx tsc --noEmit in $LOVABLE_DIR"
if ! run_in "$LOVABLE_DIR" "$LOGS/lovable-tsc.log" bunx tsc --noEmit; then
  show_tail "$LOGS/lovable-tsc.log"
  die "the Lovable clone does not type-check (log: $LOGS/lovable-tsc.log)"
fi

# ---- 7. the lock on that build ------------------------------------------------------------------------------------
export VANI_RELEASE_PARENT=1 LOVABLE_DIR WORK_DIR PORT_BASE
# sub <log> <script> [arguments]: runs one of the lock scripts; SUB is what follows "RESULT: " in its last line
sub() {
  local log="$1" rc=0; shift
  run_fg "$log" bash "$@" || rc=$?
  SUB=$(grep '^RESULT:' "$log" | tail -n 1 || true)
  SUB="${SUB#RESULT: }"
  return "$rc"
}
stage "server lock" "test_server_lock.sh on $LOVABLE_DIR/.output"
if ! sub "$LOGS/server-lock.log" "$HERE/test_server_lock.sh" "$LOVABLE_DIR/.output"; then
  { grep '^FAIL' "$LOGS/server-lock.log" | head -n 20 | sed 's/^/    /'; } || true
  die "the server lock does not hold on this build: ${SUB:-no result} (log: $LOGS/server-lock.log)"
fi
say "server lock — $SUB"
stage "browser lock" "locktest.sh on a copy of the clone built against the mock login backend"
if ! sub "$LOGS/locktest.log" "$HERE/locktest.sh"; then
  { grep -E '^    FAIL' "$LOGS/locktest.log" | head -n 20; } || true
  die "the lock fails in the browser: ${SUB:-no result} (log: $LOGS/locktest.log)"
fi
say "browser lock — $SUB"
SUMMARY="app ${COMMIT:0:12}, data ${DATA:0:12}; smoke $OKS/$ALL, server lock $(printf '%s' "$SUB_SERVER" | cut -d, -f1), browser lock $(printf '%s' "$SUB" | cut -d, -f1)"
