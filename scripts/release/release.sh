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
#   TESTS_FROM   commit (default): the tests (scripts/qa: smoke test, behaviour tests, links and fidelity checks, the
#                QA server; scripts/release: the two lock suites) are those of the released commit, run against the
#                data commit's files (a data folder of the working folder that differs is exported from the data commit)
#                — scripts, expected numbers, data and build are what is shipped, also when an earlier commit is
#                released again.
#                tree: the tests of the working folder (e.g. when an earlier commit's own tests are broken)
#   DATA_CHECK=0 · UNIT=0 · LINKS=0 · CRAWL=0 · FIDELITY=0 · DB_RULES=0 · FLOWS=0 · FLOWS_MOBILE=0 · SMOKE_LOOKS=0   skip that stage or
#                part (say why in the release notes)
#   DATA_VERIFY=1  the data check also rebuilds index, songs, graph and coverage and compares them file by file
#                (scripts/build_all.py --verify, about ten minutes); a list instead of 1 names the builders, e.g.
#                DATA_VERIFY=index,songs,graph,coverage,kg (the knowledge layer: about 5 minutes more — 308 s on 7 Dec 2026)
#   SMOKE_LOOKS  the themes of the second smoke pass, default light,sepia (desktop and phone width)
#   SMOKE_LOOKS_ONLY  its addresses (prefixes, as smoke.mjs --only), default: the reading pages and lists below
#   FLOWS_FAIL_ON_FLAKY=1  a flow that failed once and passed on its retry stops the release too (default: it is named
#                in the RESULT line and in release.json, and looked at before the next release)
#   FLOWS_CONSOLE=note  console errors and failed requests do not fail a flow (say why in the release notes)
#   LOVABLE_BRANCH  the branch Lovable builds, default main: the clone must be on it
#   FIDELITY_SKIP  names of fidelity checks not to run, e.g. "letters songs" while a known page fault is being fixed
#                (say why in the release notes); the others still run
#   EXTRA_CHECKS  further checks by name, default "doclint routes": routes (every address builder and menu entry
#                leads to a page: scripts/qa/routes_check.mjs, under a second; stops the release), motion (the page test
#                once more with animations on: smoke.mjs --motion, about 5 minutes), design (design rules against their baseline), strict
#                (the stricter type check against its baseline), doclint (what the guides contradict; never stops),
#                phone (76 pages at 375 px), budgets (speed budgets; load-sensitive), a11y (axe-core and a Tab walk)
#
# Stages, in order — the release stops at the first one that fails:
#   export             the commit, without the data folders, into WORK_DIR/src
#   typecheck          tsc on the export
#   build              production build of the export
#   (before the export: the sync guard — scripts/changelog.py check — stops a release that would carry, unseen, a
#    source sync that removed texts or raised a watched count; after the type check: the committed globe module must
#    be made from the installed packages — scripts/vendor/globe_gl.mjs --check)
#   data check         the shipped data is not older than its generators, reviewed lists and mirrors
#                      (scripts/build_all.py --check; DATA_VERIFY=1: --verify, rebuilt and compared file by file)
#   unit               the pure functions every page trusts: scripts/qa/unit/*.test.mjs with node --test (no dependency)
#   links              every reference in the data leads to something that exists (scripts/qa/links.py, no browser)
#   fidelity           the texts on the page are the texts of the source: every scripts/qa/fidelity/*.{mjs,cjs,py}
#                      of the commit, not those named in FIDELITY_SKIP (a commit without any: the stage says so)
#   db rules           the database rules person by person on a throwaway PostgreSQL 16, socket only
#                      (supabase/tests/test_rules.sh, lock-server's; DB_RULES=0 skips it where PostgreSQL 16 is missing)
#   smoke              every address of the app in a real browser, dark theme, desktop (scripts/qa/smoke.mjs)
#   looks              the reading pages and lists again in the light and sepia themes, at desktop and phone width
#   rendered links     every link the pages draw leads to a route; a sample opened, #anchors included (crawl_links.mjs)
#   flows              behaviour tests: each feature used as a reader would (scripts/qa/flows.mjs), on the same server,
#                      at desktop and at phone size (flows that need a keyboard or a mouse are skipped on the phone)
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
# WORK_DIR/release.json records what was released and what each stage found (scripts/ops/record_release.py reads it).
# What each stage proves and does not prove, going back to an earlier release, publishing in Lovable, troubleshooting:
# docs/RELEASING.md.
set -euo pipefail
TOOL=release
# shellcheck source=scripts/release/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

case "${1:-}" in -h|--help) print_help "${BASH_SOURCE[0]}"; exit 0 ;; esac
PUSH="${PUSH:-1}"
case "$PUSH" in 0|1) ;; *) usage_error "PUSH must be 1 (commit and push) or 0 (stop before the commit), got '$PUSH'" ;; esac
TESTS_FROM="${TESTS_FROM:-commit}"
case "$TESTS_FROM" in commit|tree) ;; *) usage_error "TESTS_FROM must be commit (the tests of the released commit) or tree (those of the working folder), got '$TESTS_FROM'" ;; esac
[ $# -le 2 ] || usage_error "too many arguments: release.sh \"<commit message>\" [<commit>]"
MSG="${1:-}"; COMMIT_ARG="${2:-}"
if [ "$PUSH" = 1 ] && [ -z "$MSG" ]; then usage_error "give the commit message for the Lovable repository as the first argument, or rehearse with PUSH=0"; fi
USER_DATA_ORIGIN="${DATA_ORIGIN:-}"

arm
STAGE="preparing"
need node git curl tar bun bunx python3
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
  if [ "$TESTS_FROM" = commit ]; then
    say "note: the data files in the working folder differ from data commit ${DATA:0:12}: the tests read the data commit's version of the folders that differ (exported into WORK_DIR/tests), as the release does"
  else
    say "note: the data files in the working folder differ from data commit ${DATA:0:12}. The tests read the working folder (TESTS_FROM=tree); the release will read the commit."
  fi
fi
# The sync guard (read-only): exit 3 = the last source sync removed texts or raised a watched count of the coverage
# index, and nobody has acknowledged it ("sync-ack <source commit>" in the HANDOFF.md session log). docs/RELEASING.md §4.
if [ -f "$REPO/scripts/changelog.py" ]; then
  rc=0; python3 -B "$REPO/scripts/changelog.py" check > "$LOGS/sync-guard.log" 2>&1 || rc=$?
  case "$rc" in
    0) say "$(grep -v '^[[:space:]]*$' "$LOGS/sync-guard.log" | tail -n 1)" ;;        # "sync guard: nothing unexpected …"
    3) show_tail "$LOGS/sync-guard.log" 30
       die "the sync guard stops the release: a source sync did something a release must not carry unseen (above; log: $LOGS/sync-guard.log). Look at it; then write 'sync-ack <source commit>' in the HANDOFF.md session log entry that says what was looked at, and run again" ;;
    *) show_tail "$LOGS/sync-guard.log" 20
       die "the sync guard (scripts/changelog.py check) could not run: exit $rc (log: $LOGS/sync-guard.log)" ;;
  esac
fi

# ---- the Lovable clone: its branch, and Lovable's own commits ---------------------------------------------------
L_BRANCH=$(git -C "$LOVABLE_DIR" symbolic-ref --quiet --short HEAD || true)
[ -n "$L_BRANCH" ] || die "$LOVABLE_DIR is not on a branch (detached HEAD) — check out the branch Lovable publishes from"
[ "$L_BRANCH" = "${LOVABLE_BRANCH:-main}" ] || die "$LOVABLE_DIR is on branch $L_BRANCH, but Lovable builds ${LOVABLE_BRANCH:-main} — check it out (HANDOFF.md §3 step 1, Branches) or set LOVABLE_BRANCH=$L_BRANCH on purpose"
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
# Generated code committed with the app must be made from what is installed: the trimmed globe module (A9c-07).
if [ -f "$REL/scripts/vendor/globe_gl.mjs" ]; then
  if ! run_in "$REL" "$LOGS/globe-check.log" node scripts/vendor/globe_gl.mjs --check; then
    show_tail "$LOGS/globe-check.log" 8
    die "the globe module of commit ${COMMIT:0:12} is not made from the installed globe packages (log: $LOGS/globe-check.log) — run 'node scripts/vendor/globe_gl.mjs' in $REPO, commit, push, and release again"
  fi
  say "globe module — $(grep -v '^[[:space:]]*$' "$LOGS/globe-check.log" | tail -n 1)"
fi

# ---- build --------------------------------------------------------------------------------------------------------
stage "build" "production build of the export → $WORK_DIR/dist"
if ! run_in "$REL" "$LOGS/build.log" env BUILD_COPY_PUBLIC=0 PRERENDER=0 "$REL/node_modules/.bin/vite" build --outDir "$DIST" --emptyOutDir; then
  show_tail "$LOGS/build.log"
  die "commit ${COMMIT:0:12} does not build (log: $LOGS/build.log). If a file is reported missing, check that it is committed and pushed: the build sees the commit, not the working folder"
fi
[ -f "$DIST/index.html" ] || die "the build left no index.html in $DIST (log: $LOGS/build.log)"

# ---- the tests: those of the released commit (TESTS_FROM=commit) or of the working folder (TESTS_FROM=tree) ---------
# QA is the folder the tests run from. For "commit" it is the export with the data folders put in (below): scripts/qa
# and scripts/release (the lock suites) are COPIED (the scripts find the data from their own location, and Node would
# follow a link back into the export), everything else is linked (docs/RELEASING.md §3, §4).
if [ "$TESTS_FROM" = commit ]; then
  QA="$WORK_DIR/tests"
  rm -rf "$QA"; mkdir -p "$QA/scripts" "$QA/public" "$QA/data"
  for e in "$REL"/* "$REL"/.[!.]*; do
    [ -e "$e" ] || continue
    case "$(basename "$e")" in scripts|public|data) ;; *) ln -s "$e" "$QA/" ;; esac
  done
  for e in "$REL"/scripts/* "$REL"/public/* "$REL"/data/*; do
    [ -e "$e" ] || continue
    case "$e" in "$REL/scripts/qa"|"$REL/scripts/release") cp -R "$e" "$QA/${e#"$REL"/}" ;; *) ln -s "$e" "$QA/${e#"$REL"/}" ;; esac
  done
  # the data: a folder of the working folder that is as in the data commit is linked; one that differs (going back to
  # an earlier release, or data not yet committed) is exported from the data commit — the tests read what is shipped
  DATA_FROM=""
  for p in "${DATA_PATHS[@]}"; do
    if git -C "$REPO" diff --quiet "$DATA" -- "$p" 2>/dev/null; then
      ln -s "$REPO/$p" "$QA/$p"
    else
      mkdir -p "$QA/$p"; DATA_FROM="$DATA_FROM $p"
      if git -C "$REPO" cat-file -e "$DATA:$p" 2>/dev/null; then
        git -C "$REPO" archive "$DATA" -- "$p" | tar -x -C "$QA" || die "could not export $p of data commit ${DATA:0:12} for the tests"
      fi
    fi
  done
  QA_FROM="the tests of commit ${COMMIT:0:12}"
else
  QA="$REPO"; QA_FROM="the tests of the working folder (TESTS_FROM=tree)"
fi
[ -f "$QA/scripts/qa/serve.mjs" ] && [ -f "$QA/scripts/qa/smoke.mjs" ] || die "$QA_FROM have no scripts/qa/serve.mjs and smoke.mjs — release this commit with TESTS_FROM=tree"
if [ -n "${DATA_FROM:-}" ]; then
  say "tests: $QA_FROM, run against the data of data commit ${DATA:0:12} (exported into $QA for:$DATA_FROM; the rest is the same in $REPO)"
else
  say "tests: $QA_FROM, run against the data of $REPO"
fi

# ---- the data check: the shipped data is what the commit's generators make of the mirrors (index-a, A10c-23) --------
# scripts/build_all.py --check runs nothing and takes a second: exit 10 = a generator's data is older than its script,
# its reviewed lists or a mirror. kgcensus and kgdoc write only scripts/kg and docs, nothing that is shipped: a note.
# DATA_VERIFY=1 also rebuilds index, songs, graph and coverage beside the data and compares file by file (--verify,
# about ten minutes; its scratch copy goes into WORK_DIR).
DATA_RES="not run (DATA_CHECK=0)"
if [ "${DATA_CHECK:-1}" != 0 ]; then
  if [ ! -f "$QA/scripts/build_all.py" ] || ! grep -q -- '--check' "$QA/scripts/build_all.py"; then
    DATA_RES="not run (no scripts/build_all.py --check in $QA_FROM)"
  else
    rc=0; run_in "$QA" "$LOGS/data-check.log" python3 -B scripts/build_all.py --check || rc=$?
    STALE=$(awk '$3 == "STALE" { printf "%s ", $1 }' "$LOGS/data-check.log"); STALE="${STALE% }"
    SHIPPED=""; for n in $STALE; do case "$n" in kgcensus|kgdoc) ;; *) SHIPPED="$SHIPPED $n" ;; esac; done
    case "$rc" in
      0) DATA_RES="every generator's data is up to date" ;;
      10) if [ -n "$SHIPPED" ] || [ -z "$STALE" ]; then
            show_tail "$LOGS/data-check.log" 12
            die "the data is older than what it is made from:${SHIPPED:- see the log} (scripts/build_all.py --check; log: $LOGS/data-check.log). Regenerate it (LOCK_DIR=… bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py), save, push and release; or DATA_CHECK=0 and say why in the release notes"
          fi
          DATA_RES="up to date apart from $STALE (nothing shipped)" ;;
      *) show_tail "$LOGS/data-check.log"; die "the data check could not run (scripts/build_all.py --check, exit $rc; log: $LOGS/data-check.log)" ;;
    esac
    if [ "${DATA_VERIFY:-0}" != 0 ]; then
      VO=(); [ "$DATA_VERIFY" = 1 ] || VO=(--only "$DATA_VERIFY")
      stage "data verify" "scripts/build_all.py --verify ${VO[*]:-(index, songs, graph, coverage)}: rebuilt beside the data and compared"
      rc=0; run_in "$QA" "$LOGS/data-verify.log" env TMPDIR="$WORK_DIR" python3 -B scripts/build_all.py --verify ${VO[@]+"${VO[@]}"} || rc=$?
      case "$rc" in
        0) DATA_RES="$DATA_RES; verified file by file" ;;
        11) show_tail "$LOGS/data-verify.log"; die "the data is not what the scripts make of the mirrors: files differ (scripts/build_all.py --verify; log: $LOGS/data-verify.log)" ;;
        *) show_tail "$LOGS/data-verify.log"; die "the data verification could not run (exit $rc; log: $LOGS/data-verify.log)" ;;
      esac
    fi
  fi
fi
say "data check — $DATA_RES"

# ---- unit tests ---------------------------------------------------------------------------------------------------
# scripts/qa/unit/*.test.mjs with node's own test runner (no dependency): the pure functions every page trusts (verse
# ids and labels, the link code of the source, citations, folding, dates) and the helpers of the behaviour tests.
UNIT_RES="not run (UNIT=0)"
if [ "${UNIT:-1}" != 0 ]; then
  UNIT_FILES=("$QA"/scripts/qa/unit/*.test.mjs)
  if [ ! -f "${UNIT_FILES[0]}" ]; then
    UNIT_RES="not run (no scripts/qa/unit/*.test.mjs in $QA_FROM)"; say "unit — $UNIT_RES"
  else
    stage "unit" "${#UNIT_FILES[@]} file(s) of unit tests (node --test)"
    rc=0; run_in "$QA" "$LOGS/unit.log" env UNIT_OUT="$WORK_DIR" node --test "${UNIT_FILES[@]}" || rc=$?
    UP=$(grep -E '^# pass ' "$LOGS/unit.log" | tail -n 1 | awk '{print $3}'); UF=$(grep -E '^# fail ' "$LOGS/unit.log" | tail -n 1 | awk '{print $3}')
    if [ "$rc" != 0 ]; then
      { grep -E '^not ok|expected|actual' "$LOGS/unit.log" | head -n 20 | sed 's/^/    /'; } || true
      die "the unit tests failed (exit $rc): ${UF:-?} failed, ${UP:-?} passed (log: $LOGS/unit.log)"
    fi
    UNIT_RES="${UP:-?} passed"; say "unit — $UNIT_RES"
  fi
fi

# ---- links --------------------------------------------------------------------------------------------------------
LINKS_RES="not run (LINKS=0)"
if [ "${LINKS:-1}" != 0 ]; then
  if [ -f "$QA/scripts/qa/links.py" ]; then
    stage "links" "every reference in the data leads to something that exists"
    rc=0
    run_fg "$LOGS/links.log" python3 -B "$QA/scripts/qa/links.py" --out "$WORK_DIR/links/map.json" || rc=$?
    LINKS_LAST=$(grep '^RESULT:' "$LOGS/links.log" | tail -n 1 || true); LINKS_LAST="${LINKS_LAST#RESULT: }"
    if [ "$rc" != 0 ]; then
      { grep -E '^    BROKEN|broken [1-9]|^links:' "$LOGS/links.log" | head -n 30 | sed 's/^/    /'; } || true
      die "the links check failed (exit $rc): ${LINKS_LAST:-no result} (log: $LOGS/links.log, map: $WORK_DIR/links/map.json)"
    fi
    LINKS_RES="${LINKS_LAST%% (*}"
    say "links — $LINKS_RES"
  else
    LINKS_RES="not run (scripts/qa/links.py is not in $QA_FROM)"; say "links — $LINKS_RES"
  fi
fi

# ---- fidelity -----------------------------------------------------------------------------------------------------
# Every top-level scripts/qa/fidelity/*.{mjs,cjs,py} whose name does not start with "_" (nor is lib.*): exit 0 = the texts match (known,
# accepted differences aside), 1 = a difference, 2 = cannot run; its last line is its summary. docs/RELEASING.md §6.
FID_RES="not run (FIDELITY=0)"
if [ "${FIDELITY:-1}" != 0 ]; then
  FID_FILES=()
  for f in "$QA"/scripts/qa/fidelity/*.mjs "$QA"/scripts/qa/fidelity/*.cjs "$QA"/scripts/qa/fidelity/*.py; do
    [ -f "$f" ] || continue
    case "$(basename "$f")" in _*|lib.*) ;; *) FID_FILES+=("$f") ;; esac      # helpers are not checks
  done
  if [ "${#FID_FILES[@]}" = 0 ]; then
    FID_RES="no checks in scripts/qa/fidelity/ yet"; say "fidelity — $FID_RES"
  else
    stage "fidelity" "${#FID_FILES[@]} check(s): the texts on the page against the source"
    FID_RES=""
    for f in "${FID_FILES[@]}"; do
      name=$(basename "$f"); name="${name%.*}"; rc=0
      case " ${FIDELITY_SKIP:-} " in *" $name "*)
        say "fidelity — $name: skipped (FIDELITY_SKIP)"; FID_RES="${FID_RES:+$FID_RES; }$name: skipped (FIDELITY_SKIP)"; continue ;; esac
      mkdir -p "$WORK_DIR/fidelity/$name"
      case "$f" in
        *.py) run_in "$QA" "$LOGS/fidelity-$name.log" env FIDELITY_OUT="$WORK_DIR/fidelity/$name" python3 -B "$f" || rc=$? ;;
        *)    run_in "$QA" "$LOGS/fidelity-$name.log" env FIDELITY_OUT="$WORK_DIR/fidelity/$name" node "$f" || rc=$? ;;
      esac
      last=$(grep -v '^[[:space:]]*$' "$LOGS/fidelity-$name.log" | tail -n 1 || true)
      if [ "$rc" != 0 ]; then
        show_tail "$LOGS/fidelity-$name.log" 20
        die "the fidelity check $name failed (exit $rc): ${last:-no output} (log: $LOGS/fidelity-$name.log, reports: $WORK_DIR/fidelity/$name)"
      fi
      say "fidelity — $name: ${last:-passed}"
      FID_RES="${FID_RES:+$FID_RES; }$name: ${last:-passed}"
    done
  fi
fi

# ---- the database rules ------------------------------------------------------------------------------------------
# supabase/tests/test_rules.sh of the commit: the migrations applied twice to a stand-in for Supabase on a throwaway
# PostgreSQL 16 (its own temporary folder, a socket, no TCP port), then what each kind of person may do. Last line
# "RESULT: n passed, m failed"; exit 2 when PostgreSQL 16 is missing (PG_BIN) — DB_RULES=0 then, and say why.
DB_RES="not run (DB_RULES=0)"
if [ "${DB_RULES:-1}" != 0 ]; then
  if [ -f "$REL/supabase/tests/test_rules.sh" ]; then
    stage "db rules" "the database rules person by person on a throwaway PostgreSQL 16 (supabase/tests/test_rules.sh)"
    rc=0; run_in "$REL" "$LOGS/db-rules.log" env -u WORK_DIR bash supabase/tests/test_rules.sh || rc=$?
    DB_RES=$(grep '^RESULT:' "$LOGS/db-rules.log" | tail -n 1 || true); DB_RES="${DB_RES#RESULT: }"
    if [ "$rc" != 0 ]; then
      { grep -E '^FAIL' "$LOGS/db-rules.log" | head -n 20 | sed 's/^/    /'; } || true
      show_tail "$LOGS/db-rules.log" 5
      die "the database rules failed (exit $rc): ${DB_RES:-no result} (log: $LOGS/db-rules.log)"
    fi
    say "db rules — ${DB_RES:-passed}"
  else
    DB_RES="not run (supabase/tests/test_rules.sh is not in commit ${COMMIT:0:12})"; say "db rules — $DB_RES"
  fi
fi

# ---- further checks, by name (EXTRA_CHECKS; qa-smoke's scripts) -------------------------------------------------------
# Each prints one line per item and a summary line; exit 1 = a fault (the release stops), 2 = could not run. doclint
# only reports. design and strict compare with baselines that are regenerated after the audit build (--update).
EXTRA_RES=""
extra_check() {   # extra_check <name>
  local x="$1" rc=0 last; local cmd=()
  case "$x" in
    design)  cmd=(node "$QA/scripts/qa/design_rules.mjs") ;;
    strict)  cmd=(node "$QA/scripts/qa/tsc_strict.mjs") ;;
    doclint) cmd=(python3 -B "$QA/scripts/qa/doclint.py") ;;
    routes)  cmd=(node "$QA/scripts/qa/routes_check.mjs") ;;
    motion)  cmd=(node "$QA/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_QA" --motion --concurrency "${SMOKE_CONCURRENCY:-3}" --out "$WORK_DIR/smoke-motion") ;;
    phone)   cmd=(node "$QA/scripts/qa/phone_overflow.cjs" "http://127.0.0.1:$PORT_QA" "$WORK_DIR/phone_overflow.json") ;;
    budgets) cmd=(node "$QA/scripts/qa/budgets.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$WORK_DIR/budgets") ;;
    a11y)    cmd=(node "$QA/scripts/qa/a11y.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$WORK_DIR/a11y") ;;
    *) die "EXTRA_CHECKS: no check named '$x' (design, strict, doclint, routes, phone, budgets, a11y, motion)" ;;
  esac
  local script="" a; for a in "${cmd[@]}"; do case "$a" in *.mjs|*.cjs|*.py) script="$a"; break ;; esac; done
  if [ ! -f "$script" ]; then
    say "$x — not run (scripts/qa/$(basename "$script") is not in $QA_FROM)"; EXTRA_RES="${EXTRA_RES:+$EXTRA_RES; }$x: not run"; return 0
  fi
  stage "$x" "scripts/qa/$(basename "$script")"
  run_in "$QA" "$LOGS/check-$x.log" "${cmd[@]}" || rc=$?
  last=$(grep -v '^[[:space:]]*$' "$LOGS/check-$x.log" | tail -n 1 || true)
  if [ "$rc" != 0 ] && [ "$x" != doclint ]; then
    show_tail "$LOGS/check-$x.log" 20
    die "the $x check failed (exit $rc): ${last:-no output} (log: $LOGS/check-$x.log)"
  fi
  say "$x — ${last:-done}"; EXTRA_RES="${EXTRA_RES:+$EXTRA_RES; }$x: ${last:-done}"
}
for X in ${EXTRA_CHECKS-doclint routes}; do case "$X" in design|strict|doclint|routes) extra_check "$X" ;; esac; done

# ---- smoke --------------------------------------------------------------------------------------------------------
stage "smoke" "every address of the app in a browser, served on port $PORT_QA"
start_bg "$LOGS/qa-server.log" node "$QA/scripts/qa/serve.mjs" --dist "$DIST" --port "$PORT_QA"
QA_PID=$LAST_PID
wait_http "the server for the smoke test" "$QA_PID" "http://127.0.0.1:$PORT_QA/" "$LOGS/qa-server.log"
# smoke_pass <log name> <out folder> [smoke.mjs options]: runs one pass, stops the release unless every page passed;
# SMOKE_N = "<passed>/<all>"
smoke_pass() {
  local name="$1" out="$2" rc=0 last oks all rest what="it did not finish"; shift 2
  run_fg "$LOGS/$name.log" node "$QA/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_QA" --concurrency "${SMOKE_CONCURRENCY:-3}" --out "$out" "$@" || rc=$?
  last=$(tail -n 1 "$LOGS/$name.log" 2>/dev/null || true)       # "82/82 passed → …/report.json"
  case "$last" in
    [0-9]*/[0-9]*" passed"*)
      oks="${last%%/*}"; rest="${last#*/}"; all="${rest%% *}"; what="$oks of $all pages passed"
      if [ "$rc" = 0 ] && [ "$oks" = "$all" ] && [ "$all" -ge 1 ] 2>/dev/null; then SMOKE_N="$oks/$all"; return 0; fi ;;
  esac
  { grep -v '^ok ' "$LOGS/$name.log" | head -n 30 | sed 's/^/    /'; } || true
  die "the $name test failed: $what (exit $rc; log: $LOGS/$name.log, report: $out/report.json)"
}
smoke_pass smoke "$WORK_DIR/smoke"
OKS="${SMOKE_N%%/*}"; ALL="${SMOKE_N#*/}"
say "smoke — $OKS/$ALL addresses passed"
LOOKS_RES="not run (SMOKE_LOOKS=0)"
if [ "${SMOKE_LOOKS:-light,sepia}" != 0 ]; then
  stage "looks" "the reading pages and lists in ${SMOKE_LOOKS:-light,sepia}, at desktop and phone width"
  smoke_pass smoke-looks "$WORK_DIR/smoke-looks" --themes "${SMOKE_LOOKS:-light,sepia}" --mobile \
    --only "${SMOKE_LOOKS_ONLY:-/verse/BG_2_13,/read/BG,/books/,/lectures,/letters,/songs,/search,/today,/people/,/knowledge/concept/,/timeline,/places/,/me,/login}"
  LOOKS_RES="$SMOKE_N (${SMOKE_LOOKS:-light,sepia}; desktop + phone)"
  say "looks — $LOOKS_RES pages passed"
fi

# ---- rendered links -----------------------------------------------------------------------------------------------
# The links the app DRAWS lead somewhere (A10a-02): every in-app link on every address of the page test is checked
# against the route patterns, file links are requested, and a sample of targets per pattern and #anchor kind is opened
# (scripts/qa/crawl_links.mjs). CRAWL=0 skips it (say why).
CRAWL_RES="not run (CRAWL=0)"
if [ "${CRAWL:-1}" != 0 ]; then
  if [ -f "$QA/scripts/qa/crawl_links.mjs" ]; then
    stage "rendered links" "every link the pages draw against the routes; a sample opened, #anchors included"
    rc=0; run_fg "$LOGS/crawl.log" node "$QA/scripts/qa/crawl_links.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$WORK_DIR/crawl" --concurrency "${SMOKE_CONCURRENCY:-3}" || rc=$?
    CRAWL_LAST=$(grep -v '^[[:space:]]*$' "$LOGS/crawl.log" | tail -n 1 || true)
    if [ "$rc" != 0 ]; then
      { grep -E '^(DEAD|FAIL)' "$LOGS/crawl.log" | head -n 30 | sed 's/^/    /'; } || true
      die "the rendered links check failed (exit $rc): ${CRAWL_LAST:-no output} (log: $LOGS/crawl.log, report: $WORK_DIR/crawl/report.json)"
    fi
    CRAWL_RES="${CRAWL_LAST#PASS — crawl: }"; CRAWL_RES="${CRAWL_RES%% → *}"; say "rendered links — $CRAWL_RES"
  else
    CRAWL_RES="not run (scripts/qa/crawl_links.mjs is not in $QA_FROM)"; say "rendered links — $CRAWL_RES"
  fi
fi

# ---- flows --------------------------------------------------------------------------------------------------------
# Behaviour tests on the same server: a layer switches off and stays off, ⌘K jumps, the time lens narrows the lists, a
# bookmark survives a reload … pass / fail per tracker row. Exit 1 = a flow failed (after one retry), 2 = cannot run.
FLOWS_RES="not run (FLOWS=0)"
if [ "${FLOWS:-1}" != 0 ] && [ ! -f "$QA/scripts/qa/flows.mjs" ]; then
  FLOWS_RES="not run (scripts/qa/flows.mjs is not in $QA_FROM)"; say "flows — $FLOWS_RES"
elif [ "${FLOWS:-1}" != 0 ]; then
  FLOWS_RES=""
  for FL_MODE in desktop $( [ "${FLOWS_MOBILE:-1}" != 0 ] && echo mobile ); do
    FL_ARGS=(); FL_OUT="$WORK_DIR/flows"
    if [ "$FL_MODE" = mobile ]; then FL_ARGS=(--mobile); FL_OUT="$WORK_DIR/flows-mobile"; fi
    stage "flows" "behaviour tests ($FL_MODE) against the same server"
    rc=0
    [ "${FLOWS_FAIL_ON_FLAKY:-0}" != 1 ] || FL_ARGS+=(--fail-on-flaky)
    run_fg "$LOGS/flows-$FL_MODE.log" node "$QA/scripts/qa/flows.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$FL_OUT" "${FL_ARGS[@]}" || rc=$?
    FL_LAST=$(grep -E '^[0-9]+/[0-9]+ flows passed' "$LOGS/flows-$FL_MODE.log" | tail -n 1 || true)   # "48/48 flows passed in 1m 16s → …"
    if [ "$rc" != 0 ]; then
      { grep -E '^(FAIL|FLAKY)|flows: ' "$LOGS/flows-$FL_MODE.log" | head -n 30 | sed 's/^/    /'; } || true
      die "the behaviour tests failed ($FL_MODE, exit $rc): ${FL_LAST:-no summary} (log: $LOGS/flows-$FL_MODE.log, report: $FL_OUT/report.json)"
    fi
    FL_SUM="${FL_LAST%% →*}"
    say "flows — $FL_MODE: ${FL_SUM:-passed}"
    FL_N="${FL_SUM%% in *}"; FL_N="${FL_N/ flows passed/}"        # "49/49" (", 1 flaky (…)" kept)
    FL_SKIP=$(grep -cE '^skip ' "$LOGS/flows-$FL_MODE.log" || true)
    FLOWS_RES="${FLOWS_RES:+$FLOWS_RES, }${FL_N:-passed} ($FL_MODE$( [ "${FL_SKIP:-0}" != 0 ] && echo ", $FL_SKIP skipped"))"
  done
fi
for X in ${EXTRA_CHECKS-doclint routes}; do case "$X" in design|strict|doclint|routes) ;; *) extra_check "$X" ;; esac; done
if [ -n "$USER_DATA_ORIGIN" ]; then
  stop_pid "$QA_PID"                              # the lock tests read their data elsewhere: this server is done
else
  DATA_ORIGIN="http://127.0.0.1:$PORT_QA"         # it serves public/ and data/stage4: the data origin of the lock tests
fi
export DATA_ORIGIN

# ---- the record of a run that passed: WORK_DIR/release.json -------------------------------------------------------
# What was released and what each stage found, for scripts/ops/record_release.py and the hand-over (docs/RELEASING.md
# §5). "since_previous_release" compares with the newest record in releases/ (written by record_release.py).
write_record() {   # write_record <released | rehearsal | nothing to release> [<v-atlas commit>]
  local pn="" papp="" pdata="" stat=""
  pn=$(for f in "$REPO"/releases/[0-9]*.json; do [ -f "$f" ] && basename "$f" .json; done | sort -n | tail -n 1)
  if [ -n "$pn" ]; then
    papp=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1], encoding="utf-8")).get("app") or "")' "$REPO/releases/$pn.json" 2>/dev/null || true)
    pdata=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1], encoding="utf-8")).get("data") or "")' "$REPO/releases/$pn.json" 2>/dev/null || true)
    if [ -n "$papp" ]; then stat=$(git -C "$REPO" diff --shortstat "$papp" "$COMMIT" 2>/dev/null | sed 's/^ *//' || true); fi
  fi
  R_OUTCOME="$1" R_VATLAS="${2:-}" R_LUP="${L_UPSTREAM:-}" R_APP="$COMMIT" R_DATA="$DATA" R_UPSTREAM="$UPSTREAM" R_SLUG="$SLUG" \
  R_PUSH="$PUSH" R_TESTS_FROM="$TESTS_FROM" R_DCHECK="${DATA_RES:-}" R_UNIT="${UNIT_RES:-}" R_LINKS="${LINKS_RES:-}" R_CRAWL="${CRAWL_RES:-}" R_FID="${FID_RES:-}" R_DB="${DB_RES:-}" R_SMOKE="${OKS:-}/${ALL:-}" \
  R_LOOKS="${LOOKS_RES:-}" R_FLOWS="${FLOWS_RES:-}" R_EXTRA="${EXTRA_RES:-}" R_SERVER="${SERVER_LOCK:-}" R_BROWSER="${BROWSER_LOCK:-}" \
  R_ELAPSED="$(elapsed)" R_TESTED="${TESTED:-}" R_PREV="$pn" R_PREV_APP="$papp" R_PREV_DATA="$pdata" R_STAT="$stat" \
  R_WATCH="$(cat "${LOCK_DIR:-${TMPDIR:-/tmp}}/source-watch.txt" 2>/dev/null | head -n 1 || true)" \
  python3 - "$WORK_DIR/release.json" <<'PY'
import json, os, sys, time
e = os.environ
g = lambda k: e.get(k) or None
prev = None
if g("R_PREV"):
    prev = {"release": int(e["R_PREV"]), "app": g("R_PREV_APP"), "data": g("R_PREV_DATA"), "app_changes": g("R_STAT"),
            "data_changed": bool(g("R_PREV_DATA")) and not e["R_DATA"].startswith(e["R_PREV_DATA"])}
rec = {
    "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "outcome": e["R_OUTCOME"],
    "app": e["R_APP"], "data": e["R_DATA"], "branch": e["R_UPSTREAM"], "repository": e["R_SLUG"],
    "vatlas": g("R_VATLAS"), "vatlas_branch": g("R_LUP"), "pushed": e["R_OUTCOME"] == "released", "tests_from": e["R_TESTS_FROM"],
    "checks": {"typecheck": "passed", "build": "passed", "data": g("R_DCHECK"), "unit": g("R_UNIT"), "links": g("R_LINKS"), "rendered_links": g("R_CRAWL"), "fidelity": g("R_FID"), "db_rules": g("R_DB"),
               "smoke": None if e.get("R_SMOKE") in (None, "", "/") else e["R_SMOKE"], "looks": g("R_LOOKS"), "flows": g("R_FLOWS"), "further": g("R_EXTRA"),
               "server_lock": g("R_SERVER"), "browser_lock": g("R_BROWSER")},
    "elapsed": g("R_ELAPSED"), "summary": g("R_TESTED"), "since_previous_release": prev,
    # when the source was last looked at (scripts/ops/watch_source.sh writes "<UTC time> <source head>"; A6b-15)
    "source_checked": dict(zip(("at", "head"), e["R_WATCH"].split()[:2])) if len(e.get("R_WATCH", "").split()) >= 2 else None,
}
with open(sys.argv[1], "w", encoding="utf-8") as fh:
    json.dump(rec, fh, indent=1, ensure_ascii=False)
PY
}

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
  write_record "nothing to release" "$(git -C "$LOVABLE_DIR" rev-parse HEAD)" || say "note: could not write $WORK_DIR/release.json"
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
# the lock suites come from the same place as the other tests (TESTS_FROM): an earlier commit released again is
# checked by its own suites, not by checks written after it
LOCKS="$QA/scripts/release"; LOCKS_FROM="$QA_FROM"
if ! { [ -f "$LOCKS/test_server_lock.sh" ] && [ -f "$LOCKS/locktest.sh" ] && [ -f "$LOCKS/lib.sh" ]; }; then
  LOCKS="$HERE"; LOCKS_FROM="the working folder (${QA_FROM} have no lock suites)"
fi
say "lock suites: $LOCKS_FROM"
stage "server lock" "test_server_lock.sh on $LOVABLE_DIR/.output"
if ! sub "$LOGS/server-lock.log" "$LOCKS/test_server_lock.sh" "$LOVABLE_DIR/.output"; then
  { grep '^FAIL' "$LOGS/server-lock.log" | head -n 20 | sed 's/^/    /'; } || true
  die "the server lock does not hold on this build: ${SUB:-no result} (log: $LOGS/server-lock.log)"
fi
SERVER_LOCK="$SUB"
say "server lock — $SERVER_LOCK"
stage "browser lock" "locktest.sh on a copy of the clone, built against the mock login backend"
if ! sub "$LOGS/locktest.log" "$LOCKS/locktest.sh"; then
  { grep -E '^    FAIL' "$LOGS/locktest.log" | head -n 20; } || true
  die "the lock fails in the browser: ${SUB:-no result} (log: $LOGS/locktest.log)"
fi
BROWSER_LOCK="${SUB%% (*}"
say "browser lock — $BROWSER_LOCK"
TESTED="app ${COMMIT:0:12}, data ${DATA:0:12}: data check $DATA_RES; unit ${UNIT_RES:-not run}; links $LINKS_RES; fidelity $FID_RES; db rules $DB_RES; smoke $OKS/$ALL; looks $LOOKS_RES; rendered links ${CRAWL_RES:-not run}; flows $FLOWS_RES${EXTRA_RES:+; $EXTRA_RES}; server lock $SERVER_LOCK; browser lock $BROWSER_LOCK"

# ---- commit + push ------------------------------------------------------------------------------------------------
CHANGED=$(git -C "$LOVABLE_DIR" status --porcelain | wc -l | tr -d ' ')
if [ "$PUSH" = 0 ]; then
  STAGE="result"
  write_record rehearsal || say "note: could not write $WORK_DIR/release.json"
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
    write_record released "$NEW_HEAD" || say "note: could not write $WORK_DIR/release.json"
    result "released — pushed ${NEW_HEAD:0:12} to $L_UPSTREAM of the Lovable repository ($TESTED; $(elapsed)). Next: publish in Lovable and check from outside — docs/RELEASING.md"
    exit 0
  fi
  if [ "$attempt" != 4 ]; then sleep $((2 ** attempt)); fi
done
show_tail "$LOGS/push.log" 6
die "commit ${NEW_HEAD:0:12} is made in $LOVABLE_DIR but could not be pushed to $L_UPSTREAM in 4 attempts (log: $LOGS/push.log). Run the release again — it tests what is there and pushes it — or push by hand: git -C $LOVABLE_DIR push $L_REMOTE HEAD:$L_MERGE"
