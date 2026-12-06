#!/bin/bash
# Run one command that writes generated data (public/index, public/kg, public/pagefind) while holding the lock that
# every git write of this checkout takes (scripts/ops/savepoint.sh, the source sync). A save can therefore never
# catch a data folder half written, and two generators never run at the same time.
#   LOCK_DIR=<the coordinator's lock folder> bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py
# LOCK_DIR must be the folder the coordinator uses for savepoint.sh (default: ${TMPDIR:-/tmp}). Waits for the lock.
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 1
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"; mkdir -p "$L" || exit 1
[ $# -gt 0 ] || { echo "usage: LOCK_DIR=… bash scripts/ops/with_data_lock.sh <command …>"; exit 2; }
echo "with_data_lock: waiting for $L/repo.lock ($(date -u +%H:%M:%S) UTC)"
exec flock "$L/repo.lock" "$@"
