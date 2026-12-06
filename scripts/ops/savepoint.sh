#!/bin/bash
# Commit everything in the working tree and push it to the current branch on origin.
#   bash scripts/ops/savepoint.sh "<commit message>"
# Meant for the way this project is built: several builders edit the tree at the same time and only the coordinator
# writes to git. One lock serialises every git write (savepoints, source syncs), a second one serialises pushes.
#   COMMIT_TRAILER  optional lines appended to the message (the session's attribution lines)
#   ALLOW_MIRROR=1  only for the save that follows a source sync: lets changes under the two mirrors into the commit
#   LOCK_DIR        where the two lock files live (default: ${TMPDIR:-/tmp}); use the same one for every script
# Never force-pushes; when origin has commits this checkout lacks (another writer, e.g. the scheduled source sync), it
# merges them if they merge cleanly and pushes again. Prints "committed <sha>" or "nothing to commit" (or "NOT
# COMMITTED: …" when git add or git commit failed), then "pushed <branch>" (or "NOT PUSHED: …"),
# then the number of files still uncommitted (builders may have written more in the meantime). Exit code 0 only when
# the save is committed (or there was nothing to commit) AND pushed; 1 when the commit or every push attempt failed.
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 1
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"; mkdir -p "$L" || exit 1
MSG="${1:-wip: work in progress}"
BRANCH=$(git rev-parse --abbrev-ref HEAD)
[ "$BRANCH" != HEAD ] || { echo "detached HEAD — check out the working branch first"; exit 1; }
(
  flock 9
  # git add fails while another process holds .git/index.lock (a builder's read-only "git status" refreshes the
  # index): try again, and never report a failed add as "nothing to commit"
  for a in 1 2 3 4 5; do
    if git add -A 2>"$L/savepoint-add.err"; then ADDED=1; break; fi
    ADDED=0; [ "$a" = 5 ] || sleep 2
  done
  if [ "$ADDED" != 1 ]; then tail -n 3 "$L/savepoint-add.err"; echo "NOT COMMITTED: git add failed (index busy?) — run this script again"; exit 1; fi
  # The two mirrors are never changed by hand (CLAUDE.md rule 1). Only a source sync may save changes under them, and
  # it says so with ALLOW_MIRROR=1. Anything else that changed there is left out of the save and reported.
  if [ "${ALLOW_MIRROR:-0}" != 1 ]; then
    MIRROR=$(git diff --cached --name-only -- public/corpus/stage3 data/stage4 | head -n 500)
    if [ -n "$MIRROR" ]; then
      echo "$MIRROR" > "$L/mirror-touched.txt"
      git reset -q -- public/corpus/stage3 data/stage4
      echo "WARNING: $(echo "$MIRROR" | wc -l) file(s) under the mirrors were changed — left out of this save (list: $L/mirror-touched.txt). Put them back: git checkout -- public/corpus/stage3 data/stage4 (and remove files that are new there)"
    fi
  fi
  if git diff --cached --quiet; then echo "nothing to commit"; else
    # "Type-check: clean | N errors" when the shared type check (scripts/ops/tsc_loop.sh, same LOCK_DIR) covers the
    # tree as saved — no .ts/.tsx file changed after that check started — so that the commits that can be released
    # again are named in the history: git log --format='%h %(trailers:key=Type-check,valueonly)'
    # (TSC_RESULT / TSC_STAMP: a result and its start stamp of another check — wait_and_release.sh passes its own)
    TC=""; TR="${TSC_RESULT:-$L/tsc-latest.txt}"; TS="${TSC_STAMP:-$L/tsc-stamp}"
    if [ -s "$TR" ] && [ -e "$TS" ] && [ -z "$(find src lovable/overlay/src -newer "$TS" \( -name '*.ts' -o -name '*.tsx' \) -print -quit 2>/dev/null)" ]; then
      TC=$(head -n 1 "$TR" | sed -nE 's/^# type check of the whole tree, started ([0-9:]+ UTC), took [0-9]+ s: ([0-9]+) errors \(exit ([0-9]+)\)$/\2 \3 \1/p')
      case "$TC" in "0 0 "*) TC="clean (shared check started ${TC#0 0 })" ;; [1-9]*) TC="${TC%% *} errors (shared check started ${TC#* * })" ;; *) TC="" ;; esac
    fi
    TRAILERS="${TC:+Type-check: $TC}"
    if [ -n "${COMMIT_TRAILER:-}" ]; then TRAILERS="${TRAILERS:+$TRAILERS
}$COMMIT_TRAILER"; fi
    if [ -n "$TRAILERS" ]; then MSG="$MSG

$TRAILERS"; fi
    if git commit -q -m "$MSG"; then echo "committed $(git rev-parse --short HEAD)"; else echo "NOT COMMITTED: git commit failed (see above)"; exit 1; fi
  fi
) 9>"$L/repo.lock"
SAVED=$?
PUSHED=0
for i in 1 2 3 4; do
  if flock "$L/push.lock" git push -q -u origin "$BRANCH" 2>&1 | tail -2; [ "${PIPESTATUS[0]}" = 0 ]; then echo "pushed $BRANCH"; PUSHED=1; break; fi
  # Refused because origin has commits this checkout lacks (another writer, e.g. the scheduled source sync)? Merge
  # them under the repository lock when they merge without a conflict — never rebase, never force — then push again.
  if git fetch -q origin "$BRANCH" 2>/dev/null && ! git merge-base --is-ancestor FETCH_HEAD HEAD; then
    if ( flock 9; git merge-tree --write-tree HEAD FETCH_HEAD >/dev/null 2>&1 && git merge -q --no-edit FETCH_HEAD ) 9>"$L/repo.lock"; then
      echo "merged $(git rev-list --count HEAD^1..FETCH_HEAD) commit(s) of origin/$BRANCH that this checkout did not have"
    else
      echo "origin/$BRANCH has commits that do not merge cleanly with this save (or would overwrite changed files) — merge them by hand: git pull --no-rebase origin $BRANCH; never force"; break
    fi
  fi
  [ "$i" = 4 ] || sleep $((2**i))
done
[ "$PUSHED" = 1 ] || echo "NOT PUSHED: $BRANCH could not be pushed to origin (see above) — the save exists only on this machine; run this script again"
git status --porcelain | wc -l
# exit code: 0 = saved (or nothing to save) and pushed; 1 = the commit or the push failed
[ "$SAVED" = 0 ] && [ "$PUSHED" = 1 ] || exit 1
