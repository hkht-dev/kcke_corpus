#!/bin/bash
# Bring new stage 3 and stage 4 files of the source repository into this one — unchanged — then rebuild what became
# stale, validate the knowledge digest and verify the mirrors byte for byte.
#   SOURCE_DIR=../kkce-kg-poc bash scripts/ops/sync_source.sh
# The source clone is only fast-forwarded locally; nothing is ever pushed to the source repository. Holds the
# repository lock of scripts/ops/savepoint.sh (same LOCK_DIR) so no savepoint commits a half-written digest.
# Afterwards: commit + push (savepoint), then release — the published site reads data at the pushed data commit.
set -euo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"
P="${SOURCE_DIR:?set SOURCE_DIR to your clone of zelarhq/kkce-kg-poc}"
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"
git -C "$P" fetch -q origin main
git -C "$P" merge -q --ff-only origin/main
echo "source clone now at $(git -C "$P" rev-parse --short=9 HEAD) ($(date -u +%H:%M:%S) UTC)"
(
  flock 9
  cd "$C"
  echo "== sync"; STAGES="3 4" SOURCE_DIR="$P" SKIP_BUILD=1 bash scripts/sync_corpus.sh 2>&1 | tail -22
  echo "== build"; python3 scripts/build_all.py 2>&1 | tail -24
  echo "== validate the knowledge digest"; python3 scripts/kg/validate_kg.py --full 2>&1 | tail -3
  echo "== verify the mirrors"; python3 scripts/verify_mirror.py 2>&1 | tail -6
  echo "== stage 3 untouched? (files changed by this run under public/corpus/stage3 that git sees as modified, want 0)"
  git status --porcelain -- public/corpus/stage3 | grep -c '^ M' || true
  echo "== done ($(date -u +%H:%M:%S) UTC)"
) 9>"$L/repo.lock"
