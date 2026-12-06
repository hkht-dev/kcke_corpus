#!/bin/bash
# Commit everything in the working tree and push it to the current branch on origin.
#   bash scripts/ops/savepoint.sh "<commit message>"
# Meant for the way this project is built: several builders edit the tree at the same time and only the coordinator
# writes to git. One lock serialises every git write (savepoints, source syncs), a second one serialises pushes.
#   COMMIT_TRAILER  optional lines appended to the message (the session's attribution lines)
#   ALLOW_MIRROR=1  only for the save that follows a source sync: lets changes under the two mirrors into the commit
#   LOCK_DIR        where the two lock files live (default: ${TMPDIR:-/tmp}); use the same one for every script
# Never force-pushes. Prints "committed <sha>" or "nothing to commit", then "pushed <branch>", then the number of files
# still uncommitted (builders may have written more in the meantime).
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 1
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"
MSG="${1:-wip: work in progress}"
BRANCH=$(git rev-parse --abbrev-ref HEAD)
[ "$BRANCH" != HEAD ] || { echo "detached HEAD — check out the working branch first"; exit 1; }
(
  flock 9
  git add -A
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
    if [ -n "${COMMIT_TRAILER:-}" ]; then MSG="$MSG

$COMMIT_TRAILER"; fi
    git commit -q -m "$MSG" && echo "committed $(git rev-parse --short HEAD)"
  fi
) 9>"$L/repo.lock"
for i in 1 2 3 4; do
  if flock "$L/push.lock" git push -q -u origin "$BRANCH" 2>&1 | tail -2; [ "${PIPESTATUS[0]}" = 0 ]; then echo "pushed $BRANCH"; break; fi
  sleep $((2**i))
done
git status --porcelain | wc -l
