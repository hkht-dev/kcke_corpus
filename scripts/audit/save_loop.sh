#!/bin/bash
# The coordinator's save loop for the audit build: every ten minutes refresh docs/audit/fix/PROGRESS.md and commit +
# push the whole tree (scripts/ops/savepoint.sh, which never force-pushes and leaves the two mirrors out).
#   LOCK_DIR=<lock folder> TRAILER_FILE=<file with the session's attribution lines> bash scripts/audit/save_loop.sh [minutes]
# minutes: how long the loop runs (default 110). A background command of a Claude Code session is stopped after two
# hours: give at most 115 and start the loop again when it ends, as long as builders are at work. The attribution is
# read from TRAILER_FILE at every save, so a change of model needs no restart. Builders never run this; only the
# coordinator writes to git.
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 1
: "${LOCK_DIR:?set LOCK_DIR (the same lock folder the builders and scripts/ops use)}"
export LOCK_DIR
END=$(( $(date +%s) + ${1:-110} * 60 ))
while [ "$(date +%s)" -lt "$END" ]; do
  sleep 600
  if [ -n "${TRAILER_FILE:-}" ] && [ -s "$TRAILER_FILE" ]; then export COMMIT_TRAILER="$(cat "$TRAILER_FILE")"; fi
  python3 scripts/audit/progress.py > "$LOCK_DIR/progress.txt" 2>&1
  line=$(grep -m1 '^\*\*730 findings' docs/audit/fix/PROGRESS.md | tr -d '*' | cut -c1-200)
  bash scripts/ops/savepoint.sh "wip: audit build in progress, save $(date -u +%H:%M) UTC — ${line:-see docs/audit/fix/PROGRESS.md}" 2>&1 | tail -n 4 | tr '\n' ' '
  echo "($(date -u +%H:%M:%S))"
done
echo "save loop ended — start it again if builders are still at work"
