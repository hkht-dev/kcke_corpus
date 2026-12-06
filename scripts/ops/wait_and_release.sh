#!/bin/bash
# Wait for a moment when the working tree type-checks, commit + push it at once, and release exactly that commit.
#   LOVABLE_DIR=../v-atlas bash scripts/ops/wait_and_release.sh "<message for this repository>" "<message for the Lovable repository>"
# For a tree that several builders edit at the same time: it type-checks only at moments. The release itself re-checks
# the exported commit (type check, build, smoke test, both lock suites) and pushes nothing when a stage fails. If only
# its type check fails (a builder saved a file between the check here and the commit), it waits and tries again.
# Afterwards publish in Lovable and check from outside: docs/RELEASING.md section 5, scripts/ops/verify_live.sh.
# Settings: LOVABLE_DIR (required), and everything scripts/release/release.sh reads (WORK_DIR, PORT_BASE, PUSH …),
# plus COMMIT_TRAILER / LOCK_DIR for the savepoint.
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 1
: "${LOVABLE_DIR:?set LOVABLE_DIR to your clone of the Lovable repository}"
OUT="${TMPDIR:-/tmp}/vani-wait-and-release.log"
for i in $(seq 1 45); do
  touch "$OUT.tsc-stamp"; t0=$(date +%s)
  if npx tsc --noEmit -p . > "$OUT.tsc" 2>&1; then
    # the save marks its commit "Type-check: clean" when no source file changed after this check started
    echo "# type check of the whole tree, started $(date -u -d "@$t0" +%H:%M:%S) UTC, took $(( $(date +%s) - t0 )) s: 0 errors (exit 0)" > "$OUT.tsc-result"
    src=0; TSC_RESULT="$OUT.tsc-result" TSC_STAMP="$OUT.tsc-stamp" bash scripts/ops/savepoint.sh "$1" > "$OUT.save" 2>&1 || src=$?
    grep -E "^(committed|nothing to commit|pushed|NOT |WARNING)" "$OUT.save"
    if [ "$src" != 0 ]; then echo "the save failed (exit $src): nothing released — read $OUT.save, repair, run again"; exit 1; fi
    H=$(git rev-parse HEAD)
    echo "try $i ($(date -u +%H:%M:%S) UTC): the tree type-checks; releasing ${H:0:7} (log: $OUT)"
    bash scripts/release/release.sh "$2" "$H" > "$OUT" 2>&1; rc=$?
    tail -1 "$OUT"
    [ $rc = 0 ] && exit 0
    if grep -q "does not type-check" "$OUT"; then echo "  that commit itself does not type-check; waiting for the next clean moment"; else exit $rc; fi
  else
    echo "try $i ($(date -u +%H:%M:%S) UTC): $(grep -c 'error TS' "$OUT.tsc") type errors, first: $(grep 'error TS' "$OUT.tsc" | head -1 | cut -c1-150)"
  fi
  sleep 20
done
echo "gave up: the tree did not type-check in 45 tries"; exit 1
