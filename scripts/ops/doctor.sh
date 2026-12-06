#!/bin/bash
# Is this machine ready to work on Vāṇī Atlas? One read-only pre-flight for a new session, before anything else
# (HANDOFF.md §3). It prints one line per item — "ready" or "NOT READY" with the exact repair — and changes nothing:
# no fetch, no install, no git write (it reads the remotes with git ls-remote).
#   bash scripts/ops/doctor.sh
#   LOVABLE_DIR=<Lovable clone> SOURCE_DIR=<source clone> LOCK_DIR=<lock folder> bash scripts/ops/doctor.sh
# Defaults: the clones side by side with this one (../v-atlas, ../kkce-kg-poc), LOCK_DIR ${TMPDIR:-/tmp}.
# Last line "RESULT: ready" (exit 0) or "RESULT: N item(s) not ready" (exit 1); notes do not count.
set -uo pipefail
C="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$C" || exit 2
LOVABLE_DIR="${LOVABLE_DIR:-$C/../v-atlas}"; SOURCE_DIR="${SOURCE_DIR:-$C/../kkce-kg-poc}"; L="${LOCK_DIR:-${TMPDIR:-/tmp}}"
SITE="${SITE:-https://vani-atlas.lovable.app}"
NOT=0
ok()   { printf 'ready      %s\n' "$*"; }
no()   { printf 'NOT READY  %s\n' "$1"; [ -z "${2:-}" ] || printf '           repair: %s\n' "$2"; NOT=$((NOT + 1)); }
note() { printf 'note       %s\n' "$*"; }

echo "== this repository ($C)"
WB=$(grep -oE 'working branch is `[^`]+`' CLAUDE.md 2>/dev/null | head -n 1 | sed -E 's/.*`([^`]+)`/\1/')
B=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")
if [ -n "$WB" ] && [ "$B" != "$WB" ]; then
  no "on branch $B, but the working branch is $WB (CLAUDE.md rule 5)" "git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*' && git fetch origin && git checkout -B $WB origin/$WB (HANDOFF.md §3 step 1)"
else ok "on the working branch $B"; fi
U=$(git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)
if [ -z "$U" ]; then no "branch $B has no upstream" "git branch --set-upstream-to=origin/$B (after git fetch origin)"
else
  REMOTE=$(git ls-remote origin "refs/heads/${U#*/}" 2>/dev/null | cut -f1)
  LOCAL=$(git rev-parse "$U" 2>/dev/null || true)
  if [ -z "$REMOTE" ]; then note "could not read origin (network?) — upstream $U not compared"
  elif [ "$REMOTE" != "$LOCAL" ]; then no "$U here is ${LOCAL:0:9}, origin has ${REMOTE:0:9}" "git fetch origin, then look at what came (git log --oneline HEAD..$U) before you work"
  else ok "upstream $U is up to date with origin (${REMOTE:0:9})"; fi
  A=$(git rev-list --count "$U..HEAD" 2>/dev/null || echo 0); [ "$A" = 0 ] || note "$A local commit(s) not pushed — bash scripts/ops/savepoint.sh pushes them"
  RECENT=$(git log -3 --since='60 minutes ago' --format='%h %ar %s' "$U" 2>/dev/null | cut -c1-110)
  [ -z "$RECENT" ] || { note "commits in the last hour on $U — another session may be at work: coordinate before you start (HANDOFF.md §3 step 6):"; printf "%s\n" "$RECENT" | sed "s/^/             /"; }
fi
if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = true ]; then
  DATA=$(git log -1 --format=%H HEAD -- public/index public/corpus public/kg public/pagefind data/stage4 2>/dev/null)
  if grep -qx "$DATA" "$(git rev-parse --absolute-git-dir)/shallow" 2>/dev/null; then
    no "the clone is shallow and its edge is the newest data commit — a release cannot find the data pin" "git fetch --deepen=500 (or --unshallow)"
  else note "the clone is shallow; the data commit ${DATA:0:9} is inside it (a release works)"; fi
else ok "full clone"; fi
for d in public/corpus/stage3 data/stage4 public/index public/kg public/pagefind; do [ -d "$d" ] || no "$d is missing" "clone the repository fully (HANDOFF.md §3 step 1)"; done
M=$(git status --porcelain -- public/corpus/stage3 data/stage4 2>/dev/null | head -n 3)
[ -z "$M" ] || no "files under the two mirrors differ from the commit (CLAUDE.md rule 1)" "git checkout -- public/corpus/stage3 data/stage4 (and remove files that are new there)"
if [ -x node_modules/.bin/tsc ] && [ -x node_modules/.bin/vite ]; then ok "node_modules (tsc, vite)"; else no "no node_modules here" "npm install"; fi

echo "== tools"
NV=$(node --version 2>/dev/null || true)
case "$NV" in v22.*|v2[3-9].*) ok "node $NV" ;; "") no "node is missing" "install Node 22" ;; *) no "node $NV — the project uses Node 22" "install Node 22" ;; esac
command -v bun >/dev/null 2>&1 && ok "bun $(bun --version 2>/dev/null)" || no "bun is missing (builds the Lovable clone)" "npm install -g bun"
for t in git curl tar python3 flock; do command -v "$t" >/dev/null 2>&1 || no "$t is missing" "install $t"; done
python3 -c 'import numpy' 2>/dev/null && ok "python3 with numpy" || no "python3 has no numpy (the generators need it)" "pip install numpy"
if PW=$(node -e 'const p=require("playwright"); console.log(p.chromium.executablePath())' 2>/dev/null) && [ -x "$PW" ]; then ok "Playwright with Chromium"
else no "Playwright or its Chromium cannot be found by Node from here" "docs/RELEASING.md §2 (in Claude's cloud image it is preinstalled and found through NODE_PATH — never 'playwright install' there)"; fi
mkdir -p "$L" 2>/dev/null && [ -w "$L" ] && ok "LOCK_DIR $L is writable" || no "LOCK_DIR $L is not writable" "give every script the same writable LOCK_DIR"

echo "== the Lovable clone ($LOVABLE_DIR)"
if [ ! -d "$LOVABLE_DIR/.git" ]; then no "no clone at $LOVABLE_DIR" "clone hkht-dev/v-atlas beside this repository, or set LOVABLE_DIR"
else
  LB=$(git -C "$LOVABLE_DIR" symbolic-ref --quiet --short HEAD || echo "(detached)")
  if [ "$LB" != main ]; then no "the Lovable clone is on $LB — Lovable builds main only" "git -C $LOVABLE_DIR checkout -B main origin/main (HANDOFF.md §3 step 1)"
  else
    LU=$(git -C "$LOVABLE_DIR" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || true)
    [ "$LU" = origin/main ] && ok "on main, tracking origin/main" || no "main of the Lovable clone does not track origin/main" "git -C $LOVABLE_DIR branch --set-upstream-to=origin/main"
  fi
  LR=$(git -C "$LOVABLE_DIR" ls-remote origin refs/heads/main 2>/dev/null | cut -f1)
  LH=$(git -C "$LOVABLE_DIR" rev-parse HEAD 2>/dev/null)
  if [ -n "$LR" ] && [ "$LR" != "$LH" ]; then note "the clone is at ${LH:0:9}, origin/main at ${LR:0:9} (Lovable's own commits?) — the release takes them first (fast-forward)"; fi
  D=$(git -C "$LOVABLE_DIR" status --porcelain 2>/dev/null | wc -l)
  [ "$D" = 0 ] && ok "the Lovable clone is clean" || note "$D changed file(s) in the Lovable clone — left by a rehearsal (PUSH=0)? git -C $LOVABLE_DIR status"
  [ -d "$LOVABLE_DIR/node_modules" ] && ok "node_modules in the Lovable clone" || no "no node_modules in the Lovable clone" "(cd $LOVABLE_DIR && bun install)"
fi

echo "== the source clone ($SOURCE_DIR)"
if [ ! -d "$SOURCE_DIR/.git" ]; then no "no clone at $SOURCE_DIR" "clone zelarhq/kkce-kg-poc (read only) beside this repository, or set SOURCE_DIR"
else
  SH=$(git -C "$SOURCE_DIR" rev-parse HEAD 2>/dev/null); SR=$(git -C "$SOURCE_DIR" ls-remote origin refs/heads/main 2>/dev/null | cut -f1)
  SEEN=$(sed -n '/^## 5\./,/^## 6\./p' HANDOFF.md | grep -oE 'last move `[0-9a-f]{7,}`' | head -n 1 | grep -oE '[0-9a-f]{7,}')
  ok "source clone at ${SH:0:9}"
  if [ -n "$SR" ] && [ -n "$SEEN" ] && [ "${SR:0:${#SEEN}}" != "$SEEN" ]; then
    note "the source has moved since HANDOFF.md §5 (${SEEN} → ${SR:0:9}): look at git -C $SOURCE_DIR diff --stat; sync only if data/stage3 or data/stage4 changed (§4.3)"
  fi
fi

echo "== network and the live site"
for h in https://github.com https://raw.githubusercontent.com https://registry.npmjs.org https://pypi.org "$SITE"; do
  c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$h/" 2>/dev/null || true)
  case "$c" in 000|"") no "$h does not answer" "ask the owner to allow the host (HANDOFF.md §3 step 4); never work around a refusal" ;; *) ok "$h answers ($c)" ;; esac
done
LIVE=$(curl -sI --max-time 15 "$SITE/" 2>/dev/null | tr -d '\r' | grep -i '^x-deployment-id:' | sed -E 's/^[^:]*:[[:space:]]*//; s/^[^.]*\.([0-9a-fA-F-]{8,})\..*$/\1/')
REC=$(sed -n '/^## 5\./,/^## 6\./p' HANDOFF.md | grep -oE 'Lovable deployment `[0-9a-f]{8}' | head -n 1 | grep -oE '[0-9a-f]{8}$')
if [ -z "$LIVE" ]; then note "the site sent no x-deployment-id"
elif [ -n "$REC" ] && [ "${LIVE:0:8}" != "$REC" ]; then no "the site serves deployment ${LIVE:0:8}, HANDOFF.md §5 records $REC" "find out who published what (Lovable editor → history), then correct §5 (scripts/ops/record_release.py)"
else ok "the live deployment ${LIVE:0:8} is the one HANDOFF.md §5 records"; fi

echo "== the hand-over: does every file and command HANDOFF.md and docs/RELEASING.md name exist?"
HC=$(LOVABLE_DIR="$LOVABLE_DIR" SOURCE_DIR="$SOURCE_DIR" python3 -B scripts/ops/check_handoff.py HANDOFF.md docs/RELEASING.md CLAUDE.md --quiet 2>&1); rc=$?
printf '%s\n' "$HC" | grep -v '^RESULT' | sed 's/^/           /'
if [ "$rc" = 0 ]; then ok "${HC##*RESULT: }"; else no "${HC##*RESULT: }" "repair the guide or restore the file it names"; fi

if [ "$NOT" = 0 ]; then echo "RESULT: ready"; exit 0; fi
echo "RESULT: $NOT item(s) not ready — the repair is under each"; exit 1
