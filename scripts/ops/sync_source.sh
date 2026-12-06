#!/bin/bash
# Bring new stage 3 and stage 4 files of the source repository into this one — unchanged — then rebuild what became
# stale, validate the knowledge digest, verify the mirrors byte for byte, and check that every reference in the
# rebuilt data leads somewhere (scripts/qa/links.py: a text renamed upstream shows here, not in a reader's browser).
#   SOURCE_DIR=../kkce-kg-poc bash scripts/ops/sync_source.sh
# The source clone is only fast-forwarded locally; nothing is ever pushed to the source repository. Holds the
# repository lock of scripts/ops/savepoint.sh (same LOCK_DIR) so no savepoint commits a half-written digest.
# Afterwards: commit + push (savepoint), then release — the published site reads data at the pushed data commit.
set -euo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"
P="${SOURCE_DIR:?set SOURCE_DIR to your clone of zelarhq/kkce-kg-poc}"
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"; mkdir -p "$L"
git -C "$P" fetch -q origin main
git -C "$P" merge -q --ff-only origin/main
echo "source clone now at $(git -C "$P" rev-parse --short=9 HEAD) ($(date -u +%H:%M:%S) UTC)"
(
  flock 9
  cd "$C"
  echo "== sync"
  rc=0; STAGES="3 4" SOURCE_DIR="$P" SKIP_BUILD=1 bash scripts/sync_corpus.sh > "$L/sync.log" 2>&1 || rc=$?
  grep -E '^\[sync\] (REFUSED|ERROR)' "$L/sync.log" || true
  sed -n '/---- summary/,$p' "$L/sync.log"
  case "$rc" in
    0) ;;
    2) echo "the sync refused: nothing was changed — the reason is above ($L/sync.log)"; exit 2 ;;
    *) echo "the sync failed (exit $rc) — $L/sync.log"; exit "$rc" ;;
  esac
  echo "== build"; python3 scripts/build_all.py 2>&1 | tail -24
  echo "== validate the knowledge digest"; python3 scripts/kg/validate_kg.py --full 2>&1 | tail -3
  echo "== verify the mirrors"; python3 scripts/verify_mirror.py 2>&1 | tail -6
  # (a text corrected upstream is a changed file here by design: the summary above lists every one — look at what
  # changed in them before releasing; the check that must find no difference is mirror vs source, just above)
  echo "== links: every reference in the rebuilt data leads somewhere (scripts/qa/links.py; want 'none broken')"
  rc=0; python3 scripts/qa/links.py --out "$L/links-map.json" > "$L/links.log" 2>&1 || rc=$?
  grep -E '^(    BROKEN|RESULT)' "$L/links.log" | head -n 30 || true
  echo "== done ($(date -u +%H:%M:%S) UTC)"
  [ "$rc" = 0 ] || { echo "the links check failed (exit $rc) — a renamed or missing id: repair the generator before saving ($L/links.log)"; exit "$rc"; }
) 9>"$L/repo.lock"
