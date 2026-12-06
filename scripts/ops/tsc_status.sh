#!/bin/bash
# The latest result of the shared type check (scripts/ops/tsc_loop.sh), whole or for the paths you name.
#   LOCK_DIR=<the coordinator's lock folder> bash scripts/ops/tsc_status.sh [path prefix …]     e.g. src/features/songs
# The first line says when the check started: your edit is covered when that time is later than your last save.
# No result, or one older than three minutes while you are editing: run `npx tsc --noEmit -p .` yourself.
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"; OUT="$L/tsc-latest.txt"
[ -s "$OUT" ] || { echo "no shared type check result yet — run: npx tsc --noEmit -p ."; exit 2; }
head -n 1 "$OUT"
if [ $# -eq 0 ]; then tail -n +2 "$OUT" | head -n 60; exit 0; fi
n=0; for p in "$@"; do while IFS= read -r line; do echo "$line"; n=$((n+1)); done < <(tail -n +2 "$OUT" | grep -F "$p" | head -n 40); done
[ $n -gt 0 ] || echo "no error in: $*"
