#!/bin/bash
# One shared type check for a checkout that many builders edit at once: checks the tree again whenever a source file
# changed, and keeps the latest result where everyone can read it (scripts/ops/tsc_status.sh). Saves every builder
# from running its own full check (about 1 GB and 6 s of processor each time).
#   LOCK_DIR=<the coordinator's lock folder> bash scripts/ops/tsc_loop.sh [minutes to run, default 110]
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 1
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"; OUT="$L/tsc-latest.txt"; STAMP="$L/tsc-stamp"; END=$(( $(date +%s) + ${1:-110} * 60 ))
rm -f "$STAMP"
while [ "$(date +%s)" -lt "$END" ]; do
  if [ ! -e "$STAMP" ] || [ -n "$(find src lovable/overlay/src -newer "$STAMP" \( -name '*.ts' -o -name '*.tsx' \) -print -quit 2>/dev/null)" ]; then
    touch "$STAMP.next"; t0=$(date +%s)
    npx tsc --noEmit -p . --incremental --tsBuildInfoFile "$L/tsc-loop.tsbuildinfo" --pretty false > "$OUT.tmp" 2>&1; rc=$?
    { echo "# type check of the whole tree, started $(date -u -d "@$t0" +%H:%M:%S) UTC, took $(( $(date +%s) - t0 )) s: $(grep -c 'error TS' "$OUT.tmp") errors (exit $rc)"; cat "$OUT.tmp"; } > "$OUT.new"
    mv "$OUT.new" "$OUT"; mv "$STAMP.next" "$STAMP"; rm -f "$OUT.tmp"
  fi
  sleep 8
done
echo "tsc_loop: ended after ${1:-110} minutes — start it again if builders are still at work"
