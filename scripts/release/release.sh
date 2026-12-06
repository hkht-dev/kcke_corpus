#!/usr/bin/env bash
# Release Vāṇī Atlas: build and test a PUSHED commit of this repository, put it on the clone of the Lovable
# repository, test the lock on that build, then commit and push the clone. What is tested is what is shipped: the
# app comes from the commit, never from the working folder. Publishing in Lovable is a separate step afterwards.
#
#   LOVABLE_DIR=<clone of the Lovable repository> scripts/release/release.sh "<commit message>" [<commit>]
#   LOVABLE_DIR=<clone> PUSH=0 scripts/release/release.sh                  rehearsal: every stage, no commit, no push
#   LOVABLE_DIR=<clone> npm run release -- "<commit message>"              the same through package.json
#   scripts/release/release.sh --help
#
#   <commit message>  for the commit in the Lovable repository; may be empty or left out with PUSH=0
#   <commit>          a commit of this repository that is on the pushed branch; default: the head of that branch
#
#   LOVABLE_DIR  required: your clone of the Lovable repository, with its dependencies installed (bun install)
#   UPSTREAM     the pushed branch of this repository; default: the upstream of the current branch (e.g. origin/main).
#                It is read as your last fetch or push left it; nothing is fetched.
#   WORK_DIR     exported sources, builds, logs, screenshots; default ${TMPDIR:-/tmp}/vani-release (never a repository)
#   PORT_BASE    default 4850; local ports used: +0 the built app next to the data (smoke test), +2 mock login
#                backend, +3 and +4 the server bundle under the test harness (+1 is the data server that
#                locktest.sh and test_server_lock.sh start when they run on their own)
#   DATA_ORIGIN  where the harness reads the data files during the lock tests; default: the server on PORT_BASE+0,
#                which serves this repository's public/ and data/stage4
#   PUSH         1 (default): commit and push the Lovable clone when every stage has passed.
#                0: stop BEFORE the commit and leave the clone as the sync made it, for you to look at.
#   COMMIT_TRAILER  optional extra lines for the end of the commit message (e.g. Co-Authored-By: …)
#   SMOKE_CONCURRENCY  how many pages the smoke test opens at once, default 3 (use 1 or 2 on a small machine)
#
# Stages, in order — the release stops at the first one that fails:
#   export             the commit, without the data folders, into WORK_DIR/src
#   typecheck          tsc on the export
#   build              production build of the export
#   smoke              every address of the app in a real browser (scripts/qa/smoke.mjs)
#   flows              behaviour tests: each feature used as a reader would (scripts/qa/flows.mjs, about 1–2.5 min),
#                      on the same server; FLOWS=0 skips them (say why in the release notes), FLOWS_MOBILE=1 adds a
#                      phone-sized run
#   sync               git pull --ff-only in the Lovable clone (also done once before the export, so that a clone
#                      that cannot be fast-forwarded stops the release at once), then lovable/apply_overlay.sh
#                      pinned to the data commit
#   lovable build      bunx vite build in the clone
#   lovable typecheck  bunx tsc --noEmit in the clone
#   server lock        test_server_lock.sh on the clone's server bundle
#   browser lock       locktest.sh: both browser suites on a copy of the clone built against the mock login backend
#   commit + push      only with PUSH=1; a normal push, never forced
# With PUSH=1, when the sync changes nothing and the clone has nothing left to push, the release ends after "sync":
# that app is already released. PUSH=0 always runs every stage.
#
# The last line of output starts with "RESULT:". Exit code 0 = every stage passed (and, with PUSH=1, it is pushed).
# What each stage proves and does not prove, publishing in Lovable, troubleshooting: docs/RELEASING.md.
set -euo pipefail
TOOL=release
# shellcheck source=scripts/release/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

case "${1:-}" in -h|--help) print_help "${BASH_SOURCE[0]}"; exit 0 ;; esac
PUSH="${PUSH:-1}"
case "$PUSH" in 0|1) ;; *) usage_error "PUSH must be 1 (commit and push) or 0 (stop before the commit), got '$PUSH'" ;; esac
[ $# -le 2 ] || usage_error "too many arguments: release.sh \"<commit message>\" [<commit>]"
MSG="${1:-}"; COMMIT_ARG="${2:-}"
if [ "$PUSH" = 1 ] && [ -z "$MSG" ]; then usage_error "give the commit message for the Lovable repository as the first argument, or rehearse with PUSH=0"; fi
USER_DATA_ORIGIN="${DATA_ORIGIN:-}"

arm
STAGE="preparing"
need node git curl tar bun bunx
setup_work
setup_lovable
take_lock
export GIT_OPTIONAL_LOCKS=0     # git only reads the corpus repository here: it must not even refresh the index

# ---- what is being released -------------------------------------------------------------------------------------
git -C "$REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "$REPO is not a git repository"
{ [ -x "$REPO/node_modules/.bin/tsc" ] && [ -x "$REPO/node_modules/.bin/vite" ]; } || die "$REPO has no installed dependencies — run 'npm install' there first"
UPSTREAM="${UPSTREAM:-$(git -C "$REPO" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)}"
[ -n "$UPSTREAM" ] || die "the current branch of $REPO has no upstream branch — push it, or name the pushed branch with UPSTREAM=<remote>/<branch>"
git -C "$REPO" rev-parse --verify --quiet "$UPSTREAM^{commit}" >/dev/null || die "the pushed branch '$UPSTREAM' is not known in $REPO"
COMMIT=$(git -C "$REPO" rev-parse --verify --quiet "${COMMIT_ARG:-$UPSTREAM}^{commit}" || true)
[ -n "$COMMIT" ] || die "'$COMMIT_ARG' is not a commit of $REPO"
git -C "$REPO" merge-base --is-ancestor "$COMMIT" "$UPSTREAM" || die "commit ${COMMIT:0:12} is not on the pushed branch $UPSTREAM — push it first (a release is made from pushed commits only)"
DATA=$(git -C "$REPO" log -1 --format=%H "$COMMIT" -- "${DATA_PATHS[@]}")
[ -n "$DATA" ] || die "no commit up to ${COMMIT:0:12} touches the data folders (${DATA_PATHS[*]})"
# In a shallow clone git sees every file as added at the edge commit: once the last real data commit lies beyond the
# edge, the line above finds the edge instead — the same data under another pin. Stop rather than pin it.
if [ "$(git -C "$REPO" rev-parse --is-shallow-repository 2>/dev/null)" = true ] && grep -qx "$DATA" "$(git -C "$REPO" rev-parse --absolute-git-dir)/shallow" 2>/dev/null; then
  die "the clone of $REPO is too shallow to find the data commit: ${DATA:0:12} is the edge of its history, not necessarily the last commit that changed the data. Deepen it — git -C $REPO fetch --deepen=500 (or --unshallow) — and run again"
fi
SLUG=$(git -C "$REPO" remote get-url "${UPSTREAM%%/*}" 2>/dev/null | sed -E 's#^.*[:/]([^/:]+/[^/]+)$#\1#; s#\.git$##' || true)
[ -n "$SLUG" ] || SLUG=$(basename "$REPO")
say "app commit ${COMMIT:0:12} of $UPSTREAM, data commit ${DATA:0:12}; Lovable clone $LOVABLE_DIR; PUSH=$PUSH; work folder $WORK_DIR"
AHEAD=$(git -C "$REPO" rev-list --count "$COMMIT..HEAD" 2>/dev/null || echo 0)
if [ "$AHEAD" != 0 ]; then say "note: the working folder is $AHEAD commit(s) ahead of ${COMMIT:0:12} — those, and anything uncommitted, are NOT in this release"; fi
if ! git -C "$REPO" diff --quiet "$DATA" -- "${DATA_PATHS[@]}" 2>/dev/null; then
  say "note: the data files in the working folder differ from data commit ${DATA:0:12}. The tests read the working folder; the release will read the commit."
fi

# ---- the Lovable clone: its branch, and Lovable's own commits ---------------------------------------------------
L_BRANCH=$(git -C "$LOVABLE_DIR" symbolic-ref --quiet --short HEAD || true)
[ -n "$L_BRANCH" ] || die "$LOVABLE_DIR is not on a branch (detached HEAD) — check out the branch Lovable publishes from"
L_REMOTE=$(git -C "$LOVABLE_DIR" config --get "branch.$L_BRANCH.remote" || true)
L_MERGE=$(git -C "$LOVABLE_DIR" config --get "branch.$L_BRANCH.merge" || true)
L_UPSTREAM=$(git -C "$LOVABLE_DIR" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)
if [ -z "$L_UPSTREAM" ]; then
  if [ "$PUSH" = 1 ]; then die "branch $L_BRANCH of $LOVABLE_DIR has no upstream branch to push to"; fi
  say "note: branch $L_BRANCH of the Lovable clone has no upstream branch — nothing to pull"
fi
pull_lovable() {   # Lovable's own commits first; only ever a fast-forward (never rebase or force-push in that repository)
  [ -n "$L_UPSTREAM" ] || return 0
  local before after
  before=$(git -C "$LOVABLE_DIR" rev-parse HEAD)
  if ! LC_ALL=C git -C "$LOVABLE_DIR" pull -q --ff-only >"$LOGS/pull.log" 2>&1; then
    show_tail "$LOGS/pull.log" 8
    if grep -q 'would be overwritten' "$LOGS/pull.log"; then
      die "could not fast-forward $LOVABLE_DIR to $L_UPSTREAM: the clone holds uncommitted files — left by a rehearsal (PUSH=0) or by a run that stopped — and new commits of $L_UPSTREAM change the same files. Put them aside with 'git -C $LOVABLE_DIR stash --include-untracked' and run again (log: $LOGS/pull.log)"
    fi
    die "could not fast-forward $LOVABLE_DIR to $L_UPSTREAM — the clone has commits that are not there, or the remote cannot be reached. Look at 'git status' and 'git log' in the clone (log: $LOGS/pull.log)"
  fi
  after=$(git -C "$LOVABLE_DIR" rev-parse HEAD)
  [ "$before" != "$after" ] || return 0
  say "the Lovable clone took new commits of $L_UPSTREAM: ${before:0:12} → ${after:0:12}"
  # a release made elsewhere may have added a package: what git brought must also be installed
  if ! git -C "$LOVABLE_DIR" diff --quiet "$before" "$after" -- package.json bun.lock; then
    say "they change its dependencies — bun install in the clone"
    if ! run_in "$LOVABLE_DIR" "$LOGS/bun-install.log" bun install; then
      show_tail "$LOGS/bun-install.log" 8
      die "the new commits of $L_UPSTREAM change the dependencies of the Lovable clone, and 'bun install' failed there (log: $LOGS/bun-install.log)"
    fi
  fi
}
pull_lovable      # now, so that a clone that cannot take them stops the release here and not after the tests

need_browser
need_free_ports "$PORT_QA" "$PORT_MOCK" "$PORT_HARNESS" "$PORT_NOCOOKIE"
if [ -n "$USER_DATA_ORIGIN" ]; then ensure_data_origin; fi     # a wrong address should fail now, not after the build

# ---- export -------------------------------------------------------------------------------------------------------
stage "export" "commit ${COMMIT:0:12} without the data folders → $WORK_DIR/src"
REL="$WORK_DIR/src"; DIST="$WORK_DIR/dist"
rm -rf "$REL" "$DIST" "$WORK_DIR/smoke"
mkdir -p "$REL"
# Everything the commit holds EXCEPT the data folders (they stay in this repository and are far too large to copy).
# Whatever the build configuration imports is therefore in the export, wherever it lives.
EXPORT=()
while IFS= read -r -d '' p; do
  case "$p" in public|data) ;; *) EXPORT+=("$p") ;; esac
done < <(git -C "$REPO" ls-tree -z --name-only "$COMMIT")
while IFS= read -r -d '' p; do
  case " ${DATA_PATHS[*]} " in *" $p "*) ;; *) EXPORT+=("$p") ;; esac
done < <(git -C "$REPO" ls-tree -z --name-only "$COMMIT" public/ data/)
git -C "$REPO" archive "$COMMIT" -- "${EXPORT[@]}" | tar -x -C "$REL"
{ [ -f "$REL/package.json" ] && [ -d "$REL/src" ] && [ -f "$REL/lovable/apply_overlay.sh" ]; } || die "the export of ${COMMIT:0:12} is incomplete (package.json, src/ or lovable/apply_overlay.sh is missing)"
link_node_modules "$REPO" "$REL"

# ---- typecheck ----------------------------------------------------------------------------------------------------
stage "typecheck" "tsc on the export"
if ! run_in "$REL" "$LOGS/tsc.log" "$REL/node_modules/.bin/tsc" --noEmit -p .; then
  show_tail "$LOGS/tsc.log"
  die "commit ${COMMIT:0:12} does not type-check (log: $LOGS/tsc.log)"
fi

# ---- build --------------------------------------------------------------------------------------------------------
stage "build" "production build of the export → $WORK_DIR/dist"
if ! run_in "$REL" "$LOGS/build.log" env BUILD_COPY_PUBLIC=0 PRERENDER=0 "$REL/node_modules/.bin/vite" build --outDir "$DIST" --emptyOutDir; then
  show_tail "$LOGS/build.log"
  die "commit ${COMMIT:0:12} does not build (log: $LOGS/build.log). If a file is reported missing, check that it is committed and pushed: the build sees the commit, not the working folder"
fi
[ -f "$DIST/index.html" ] || die "the build left no index.html in $DIST (log: $LOGS/build.log)"

# ---- smoke --------------------------------------------------------------------------------------------------------
stage "smoke" "every address of the app in a browser, served on port $PORT_QA"
start_bg "$LOGS/qa-server.log" node "$REPO/scripts/qa/serve.mjs" --dist "$DIST" --port "$PORT_QA"
QA_PID=$LAST_PID
wait_http "the server for the smoke test" "$QA_PID" "http://127.0.0.1:$PORT_QA/" "$LOGS/qa-server.log"
rc=0
run_fg "$LOGS/smoke.log" node "$REPO/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_QA" --concurrency "${SMOKE_CONCURRENCY:-3}" --out "$WORK_DIR/smoke" || rc=$?
LAST=$(tail -n 1 "$LOGS/smoke.log" 2>/dev/null || true)       # "74/74 passed → …/report.json"
SMOKE_OK=0; OKS=0; ALL=0; SMOKE="it did not finish (exit $rc)"
case "$LAST" in
  [0-9]*/[0-9]*" passed"*)
    OKS="${LAST%%/*}"; REST="${LAST#*/}"; ALL="${REST%% *}"
    SMOKE="$OKS of $ALL addresses passed"
    if [ "$rc" = 0 ] && [ "$OKS" = "$ALL" ] && [ "$ALL" -ge 1 ] 2>/dev/null; then SMOKE_OK=1; fi ;;
esac
if [ "$SMOKE_OK" != 1 ]; then
  { grep -v '^ok ' "$LOGS/smoke.log" | head -n 30 | sed 's/^/    /'; } || true
  die "the smoke test failed: $SMOKE (log: $LOGS/smoke.log, report: $WORK_DIR/smoke/report.json)"
fi
say "smoke — $OKS/$ALL addresses passed"

# ---- flows --------------------------------------------------------------------------------------------------------
# Behaviour tests on the same server: a layer switches off and stays off, ⌘K jumps, the time lens narrows the lists, a
# bookmark survives a reload … pass / fail per tracker row. Exit 1 = a flow failed (after one retry), 2 = cannot run.
FLOWS_RES="not run (FLOWS=0)"
if [ "${FLOWS:-1}" != 0 ]; then
  for FL_MODE in desktop $( [ "${FLOWS_MOBILE:-0}" = 1 ] && echo mobile ); do
    FL_ARGS=(); FL_OUT="$WORK_DIR/flows"
    if [ "$FL_MODE" = mobile ]; then FL_ARGS=(--mobile); FL_OUT="$WORK_DIR/flows-mobile"; fi
    stage "flows" "behaviour tests ($FL_MODE) against the same server"
    rc=0
    run_fg "$LOGS/flows-$FL_MODE.log" node "$REPO/scripts/qa/flows.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$FL_OUT" "${FL_ARGS[@]}" || rc=$?
    FL_LAST=$(grep -E '^[0-9]+/[0-9]+ flows passed' "$LOGS/flows-$FL_MODE.log" | tail -n 1 || true)   # "48/48 flows passed in 1m 16s → …"
    if [ "$rc" != 0 ]; then
      { grep -E '^(FAIL|FLAKY)|flows: ' "$LOGS/flows-$FL_MODE.log" | head -n 30 | sed 's/^/    /'; } || true
      die "the behaviour tests failed ($FL_MODE, exit $rc): ${FL_LAST:-no summary} (log: $LOGS/flows-$FL_MODE.log, report: $FL_OUT/report.json)"
    fi
    FL_SUM="${FL_LAST%% →*}"
    say "flows — $FL_MODE: ${FL_SUM:-passed}"
    if [ "$FL_MODE" = desktop ]; then FLOWS_RES="${FL_SUM%% in *}"; else FLOWS_RES="$FLOWS_RES; phone ${FL_SUM%% in *}"; fi
  done
fi
if [ -n "$USER_DATA_ORIGIN" ]; then
  stop_pid "$QA_PID"                              # the lock tests read their data elsewhere: this server is done
else
  DATA_ORIGIN="http://127.0.0.1:$PORT_QA"         # it serves public/ and data/stage4: the data origin of the lock tests
fi
export DATA_ORIGIN

# ---- sync ---------------------------------------------------------------------------------------------------------
stage "sync" "the export → $LOVABLE_DIR, pinned to data commit ${DATA:0:12}"
pull_lovable      # once more: whatever reached the Lovable repository while the tests ran
if ! run_fg "$LOGS/sync.log" bash "$REL/lovable/apply_overlay.sh" "$LOVABLE_DIR" --data-ref "$DATA"; then
  show_tail "$LOGS/sync.log"
  die "lovable/apply_overlay.sh stopped (log: $LOGS/sync.log)"
fi
{ grep -vE '^  [MAD] ' "$LOGS/sync.log" | tail -n 8 | sed 's/^/    /'; } || true
CHANGED=$(git -C "$LOVABLE_DIR" status --porcelain | wc -l | tr -d ' ')
UNPUSHED=0
if [ -n "$L_UPSTREAM" ]; then UNPUSHED=$(git -C "$LOVABLE_DIR" rev-list --count "$L_UPSTREAM..HEAD"); fi
if [ "$UNPUSHED" != 0 ]; then say "sync — $CHANGED file(s) changed in the Lovable clone; $UNPUSHED earlier commit(s) there are not pushed yet"; else say "sync — $CHANGED file(s) changed in the Lovable clone"; fi
if [ "$PUSH" = 1 ] && [ "$CHANGED" = 0 ] && [ "$UNPUSHED" = 0 ]; then
  STAGE="result"
  result "nothing to release — $LOVABLE_DIR already holds app ${COMMIT:0:12} with data ${DATA:0:12}, and it is pushed ($(elapsed))"
  exit 0
fi

# ---- the Lovable build ------------------------------------------------------------------------------------------
stage "lovable build" "bunx vite build in $LOVABLE_DIR"
touch "$WORK_DIR/build-started"
if ! run_in "$LOVABLE_DIR" "$LOGS/lovable-build.log" bunx vite build; then
  show_tail "$LOGS/lovable-build.log"
  die "the Lovable clone does not build (log: $LOGS/lovable-build.log). If a package cannot be resolved, run 'bun install' in $LOVABLE_DIR: its package.json may be newer than what is installed"
fi
[ "$LOVABLE_DIR/.output/server/index.mjs" -nt "$WORK_DIR/build-started" ] || die "the build wrote no new .output/server/index.mjs in $LOVABLE_DIR (log: $LOGS/lovable-build.log)"
stage "lovable typecheck" "bunx tsc --noEmit in $LOVABLE_DIR"
if ! run_in "$LOVABLE_DIR" "$LOGS/lovable-tsc.log" bunx tsc --noEmit; then
  show_tail "$LOGS/lovable-tsc.log"
  die "the Lovable clone does not type-check (log: $LOGS/lovable-tsc.log)"
fi

# ---- the lock on that build ---------------------------------------------------------------------------------------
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
SERVER_LOCK="$SUB"
say "server lock — $SERVER_LOCK"
stage "browser lock" "locktest.sh on a copy of the clone, built against the mock login backend"
if ! sub "$LOGS/locktest.log" "$HERE/locktest.sh"; then
  { grep -E '^    FAIL' "$LOGS/locktest.log" | head -n 20; } || true
  die "the lock fails in the browser: ${SUB:-no result} (log: $LOGS/locktest.log)"
fi
BROWSER_LOCK="${SUB%% (*}"
say "browser lock — $BROWSER_LOCK"
TESTED="app ${COMMIT:0:12}, data ${DATA:0:12}: smoke $OKS/$ALL, flows $FLOWS_RES, server lock $SERVER_LOCK, browser lock $BROWSER_LOCK"

# ---- commit + push ------------------------------------------------------------------------------------------------
CHANGED=$(git -C "$LOVABLE_DIR" status --porcelain | wc -l | tr -d ' ')
if [ "$PUSH" = 0 ]; then
  STAGE="result"
  result "all stages passed, nothing committed or pushed (PUSH=0) — $TESTED. $LOVABLE_DIR is left as the sync made it, with $CHANGED uncommitted file(s) ($(elapsed))"
  exit 0
fi
stage "commit + push" "$LOVABLE_DIR → $L_UPSTREAM"
if [ "$CHANGED" != 0 ]; then
  git -C "$LOVABLE_DIR" add -A
  COMMIT_ARGS=(-m "$MSG" -m "Synced from $SLUG@${COMMIT:0:7} (data ${DATA:0:7}).")
  if [ -n "${COMMIT_TRAILER:-}" ]; then COMMIT_ARGS+=(-m "$COMMIT_TRAILER"); fi
  if ! git -C "$LOVABLE_DIR" commit -q "${COMMIT_ARGS[@]}" >"$LOGS/commit.log" 2>&1; then
    show_tail "$LOGS/commit.log" 6
    die "git commit failed in $LOVABLE_DIR (log: $LOGS/commit.log)"
  fi
fi
NEW_HEAD=$(git -C "$LOVABLE_DIR" rev-parse HEAD)
: > "$LOGS/push.log"
for attempt in 1 2 3 4; do
  if git -C "$LOVABLE_DIR" push -q "$L_REMOTE" "HEAD:$L_MERGE" >>"$LOGS/push.log" 2>&1; then
    STAGE="result"
    result "released — pushed ${NEW_HEAD:0:12} to $L_UPSTREAM of the Lovable repository ($TESTED; $(elapsed)). Next: publish in Lovable and check from outside — docs/RELEASING.md"
    exit 0
  fi
  if [ "$attempt" != 4 ]; then sleep $((2 ** attempt)); fi
done
show_tail "$LOGS/push.log" 6
die "commit ${NEW_HEAD:0:12} is made in $LOVABLE_DIR but could not be pushed to $L_UPSTREAM in 4 attempts (log: $LOGS/push.log). Run the release again — it tests what is there and pushes it — or push by hand: git -C $LOVABLE_DIR push $L_REMOTE HEAD:$L_MERGE"
