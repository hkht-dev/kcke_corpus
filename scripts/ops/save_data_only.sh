#!/bin/bash
# Save a data run as a commit of its own: the mirrored source files and the generated data only (data/, public/index,
# public/kg, public/pagefind, public/corpus); the builders' code stays in the tree for the next savepoint.
#   bash data_save.sh "data: …"
# Then: bash scripts/ops/savepoint.sh (or save_code_only.sh) "wip: …" commits the rest and pushes both.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
L="${LOCK_DIR:?set LOCK_DIR}"
T="$(cat "${TRAILER_FILE:?set TRAILER_FILE (the attribution lines)}")"
MSG="${1:?message}"
(
  flock 9
  if ! git diff --cached --quiet; then echo "something is staged already — look first"; exit 1; fi
  for a in 1 2 3 4 5; do git add -A -- data public/index public/kg public/pagefind public/corpus 2>"$L/data-save-add.err" && break; sleep 2; done
  if git diff --cached --quiet; then echo "nothing to commit"; exit 0; fi
  git diff --cached --stat | tail -n 1
  git diff --cached --name-only | awk -F/ '{print $1"/"$2"/"$3}' | sort | uniq -c | sort -rn | head -n 12
  git commit -q -m "$MSG

$T" && echo "committed $(git rev-parse --short HEAD)"
) 9>"$L/repo.lock"
