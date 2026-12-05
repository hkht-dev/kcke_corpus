#!/bin/bash
# Commit everything in the working tree and push it to the current branch on origin.
#   bash scripts/ops/savepoint.sh "<commit message>"
# Meant for the way this project is built: several builders edit the tree at the same time and only the coordinator
# writes to git. One lock serialises every git write (savepoints, source syncs), a second one serialises pushes.
#   COMMIT_TRAILER  optional lines appended to the message (the session's attribution lines)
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
