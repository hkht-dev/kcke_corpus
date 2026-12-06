#!/bin/bash
# Save the builders' code and records while a data run holds the repository lock: everything in the tree EXCEPT the
# generated data and the mirrors (data/, public/index, public/kg, public/pagefind, public/corpus), which the data run is
# rewriting and which its own save commits. Takes no repository lock on purpose (the data run makes no git write; only
# the coordinator writes to git); pushes under the push lock, never forced.
#   bash code_save.sh "<message>"
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
L="${LOCK_DIR:?set LOCK_DIR}"
T="$(cat "${TRAILER_FILE:?set TRAILER_FILE (the attribution lines)}")"
MSG="${1:?message}"
BR=$(git rev-parse --abbrev-ref HEAD)
if ! git diff --cached --quiet; then echo "something is staged already — look first"; exit 1; fi
ok=0
for a in 1 2 3 4 5; do
  if git add -A -- . ':(exclude)data' ':(exclude)public/index' ':(exclude)public/kg' ':(exclude)public/pagefind' ':(exclude)public/corpus' 2>"$L/code-save-add.err"; then ok=1; break; fi
  sleep 2
done
[ "$ok" = 1 ] || { tail -n 3 "$L/code-save-add.err"; echo "NOT COMMITTED: git add failed"; exit 1; }
M=$(git diff --cached --name-only -- data public/index public/kg public/pagefind public/corpus | head -n 3)
[ -z "$M" ] || { echo "data paths staged — unstaging"; git reset -q -- data public/index public/kg public/pagefind public/corpus; }
if git diff --cached --quiet; then echo "nothing to commit"; else
  git diff --cached --shortstat
  git commit -q -m "$MSG

$T" && echo "committed $(git rev-parse --short HEAD)" || { echo "NOT COMMITTED"; exit 1; }
fi
for i in 1 2 3 4; do
  if flock "$L/push.lock" git push -q -u origin "$BR" 2>&1 | tail -2; [ "${PIPESTATUS[0]}" = 0 ]; then echo "pushed $BR"; break; fi
  [ "$i" = 4 ] && echo "NOT PUSHED" || sleep $((2**i))
done
git status --porcelain | wc -l
