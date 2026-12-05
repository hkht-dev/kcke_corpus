#!/usr/bin/env bash
# Mirror the stage-3 corpus of the source repository byte-for-byte into public/corpus/stage3/,
# record what changed, and rebuild the generated indexes.
#
#   SOURCE_REPO        owner/name on GitHub                  (default zelarhq/kkce-kg-poc)
#   SOURCE_REF         branch or tag                         (default main)
#   SOURCE_PATH        directory inside the repo             (default data/stage3)
#   SOURCE_REPO_TOKEN  token with read access to the repo    (optional for public repos)
#   SOURCE_DIR         use this local clone instead of fetching (its working tree is mirrored)
#   SOURCE_URL         override the clone URL (e.g. file:///path/to/clone, for tests)
#   FORCE=1            do not exit early when the recorded commit is unchanged
#   PRUNE_UNKNOWN=1    also delete files found in the mirror that were never mirrored from upstream
#   SYNC_EXCLUDE       name pattern of working folders that are not mirrored, at any depth (default "_*":
#                      upstream keeps its archives and repair backups in folders such as lectures/_archive
#                      and _repair_backup; they are not corpus content)
#   SKIP_BUILD=1       mirror + changelog only; SKIP_SEARCH=1 skips scripts/build_search.mjs
#   MIRROR_DIR, INDEX_DIR, SOURCE_JSON   override output locations (tests)
#
# The mirror is never edited: files are only ever copied from the source or deleted when the
# source deleted them, and the result is verified against the source's SHA-256 sums.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE_REPO="${SOURCE_REPO:-zelarhq/kkce-kg-poc}"
SOURCE_REF="${SOURCE_REF:-main}"
SOURCE_REF="${SOURCE_REF#refs/heads/}"
SOURCE_PATH="${SOURCE_PATH:-data/stage3}"
SOURCE_PATH="${SOURCE_PATH%/}"
EXCLUDE_NAME="${SYNC_EXCLUDE:-_*}"
MIRROR_DIR="${MIRROR_DIR:-$ROOT/public/corpus/stage3}"
SOURCE_JSON="${SOURCE_JSON:-$ROOT/public/corpus/SOURCE.json}"
INDEX_DIR="${INDEX_DIR:-$ROOT/public/index}"
SUMS="$INDEX_DIR/SHA256SUMS.txt"
CHANGELOG="$INDEX_DIR/changelog.json"
HELPER="$ROOT/scripts/changelog.py"
FORCE="${FORCE:-0}"
export MIRROR_DIR INDEX_DIR SOURCE_JSON

log() { printf '[sync] %s\n' "$*"; }
die() { printf '[sync] ERROR: %s\n' "$*" >&2; exit 1; }
recorded() { python3 "$HELPER" get --file "$SOURCE_JSON" --key "$1"; }
up_to_date() { log "up to date ($1)"; exit 0; }

command -v python3 >/dev/null || die "python3 is required"
command -v git >/dev/null || die "git is required"
if command -v sha256sum >/dev/null 2>&1; then SHA=(sha256sum); else SHA=(shasum -a 256); fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/stage3-sync.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

# "<sha256>  <path relative to $1>" for every file below $1, sorted by path, skipping folders named $EXCLUDE_NAME
sums_of() {
  [ -d "$1" ] || return 0
  (cd "$1" && find . -type f ! -path "*/$EXCLUDE_NAME/*" ! -path './.git/*' -print0 \
     | LC_ALL=C sort -z | xargs -0 -r "${SHA[@]}" | sed -e 's/^\\//' -e 's#  \./#  #')
}

REC_COMMIT="$(recorded commit)"; REC_HEAD="$(recorded head)"; REC_TREE="$(recorded tree)"
HEAD_SHA=""; HEAD_DATE=""; PATH_SHA=""; PATH_DATE=""; TREE=""

# ---------------------------------------------------------------- 1. locate the source tree
if [ -n "${SOURCE_DIR:-}" ]; then
  SRC="$SOURCE_DIR/$SOURCE_PATH"
  [ -d "$SRC" ] || die "$SRC does not exist"
  if git -C "$SOURCE_DIR" rev-parse --git-dir >/dev/null 2>&1; then
    HEAD_SHA="$(git -C "$SOURCE_DIR" rev-parse HEAD)"
    HEAD_DATE="$(git -C "$SOURCE_DIR" log -1 --format=%cI HEAD)"
    PATH_SHA="$(git -C "$SOURCE_DIR" log -1 --format=%H HEAD -- "$SOURCE_PATH")"
    PATH_DATE="$(git -C "$SOURCE_DIR" log -1 --format=%cI HEAD -- "$SOURCE_PATH")"
    TREE="$(git -C "$SOURCE_DIR" rev-parse "HEAD:$SOURCE_PATH" 2>/dev/null || true)"
    if [ -n "$(git -C "$SOURCE_DIR" status --porcelain -- "$SOURCE_PATH" 2>/dev/null | head -n 1)" ]; then
      log "warning: $SOURCE_DIR has uncommitted changes under $SOURCE_PATH; mirroring the working tree"
      TREE=""
    fi
  fi
  log "source: local clone $SOURCE_DIR @ ${HEAD_SHA:0:12} (path last touched by ${PATH_SHA:0:12})"
  if [ "$FORCE" != 1 ] && [ -n "$PATH_SHA" ] && [ "$PATH_SHA" = "$REC_COMMIT" ] && [ -n "$TREE" ] && [ "$TREE" = "$REC_TREE" ]; then
    up_to_date "$SOURCE_PATH last touched by ${PATH_SHA:0:12}"
  fi
else
  URL="${SOURCE_URL:-https://github.com/$SOURCE_REPO.git}"
  export GIT_TERMINAL_PROMPT=0
  if [ -n "${SOURCE_REPO_TOKEN:-}" ]; then
    # pass the token as a header through the environment: never on a command line, never written to disk
    B64="$(printf 'x-access-token:%s' "$SOURCE_REPO_TOKEN" | base64 | tr -d '\n')"
    export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="http.https://github.com/.extraheader" GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $B64"
  fi
  # 1a. cheapest check — ask the API which commit last touched the path (no clone needed)
  if [ -z "${SOURCE_URL:-}" ] && command -v curl >/dev/null 2>&1; then
    API="https://api.github.com/repos/$SOURCE_REPO/commits?path=$SOURCE_PATH&sha=$SOURCE_REF&per_page=1"
    AUTH=(); [ -n "${SOURCE_REPO_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $SOURCE_REPO_TOKEN")
    if curl -fsSL --max-time 30 ${AUTH[@]+"${AUTH[@]}"} -H "Accept: application/vnd.github+json" "$API" -o "$WORK/api.json" 2>/dev/null; then
      read -r PATH_SHA PATH_DATE < <(python3 -c 'import json,sys
try:
    c = json.load(open(sys.argv[1]))[0]; print(c["sha"], c["commit"]["committer"]["date"])
except Exception:
    print("", "")' "$WORK/api.json") || true
    fi
    if [ "$FORCE" != 1 ] && [ -n "$PATH_SHA" ] && [ "$PATH_SHA" = "$REC_COMMIT" ]; then
      up_to_date "$SOURCE_PATH last touched by ${PATH_SHA:0:12}"
    fi
  fi
  # 1b. has the branch moved at all?
  HEAD_SHA="$(git ls-remote "$URL" "$SOURCE_REF" | awk 'NR==1{print $1}')" || die "cannot reach $SOURCE_REPO (is SOURCE_REPO_TOKEN set and allowed to read it?)"
  [ -n "$HEAD_SHA" ] || die "ref '$SOURCE_REF' not found in $SOURCE_REPO"
  if [ "$FORCE" != 1 ] && [ "$HEAD_SHA" = "$REC_HEAD" ]; then
    up_to_date "$SOURCE_REF still at ${HEAD_SHA:0:12}"
  fi
  # 1c. shallow + sparse + blob-filtered clone: one commit, trees only; blobs are fetched for $SOURCE_PATH alone
  log "fetching $SOURCE_REPO@$SOURCE_REF ($SOURCE_PATH only)"
  git clone --quiet --depth 1 --filter=blob:none --sparse --no-checkout --single-branch --branch "$SOURCE_REF" "$URL" "$WORK/src" \
    || die "clone of $SOURCE_REPO failed"
  HEAD_SHA="$(git -C "$WORK/src" rev-parse HEAD)"
  HEAD_DATE="$(git -C "$WORK/src" log -1 --format=%cI HEAD)"
  TREE="$(git -C "$WORK/src" rev-parse "HEAD:$SOURCE_PATH" 2>/dev/null)" || die "$SOURCE_PATH not found in $SOURCE_REPO@$SOURCE_REF"
  if [ "$FORCE" != 1 ] && [ -n "$REC_TREE" ] && [ "$TREE" = "$REC_TREE" ]; then
    up_to_date "$SOURCE_PATH tree ${TREE:0:12} unchanged since the commit that last touched it"
  fi
  git -C "$WORK/src" sparse-checkout set --no-cone "/$SOURCE_PATH/" "!/$SOURCE_PATH/**/$EXCLUDE_NAME/"
  git -C "$WORK/src" checkout --quiet HEAD
  SRC="$WORK/src/$SOURCE_PATH"
  [ -d "$SRC" ] || die "$SOURCE_PATH is empty in $SOURCE_REPO@$SOURCE_REF"
fi
# the commit that last touched the path identifies the data; fall back to the fetched head when unknown
[ -n "$PATH_SHA" ] || { PATH_SHA="$HEAD_SHA"; PATH_DATE="$HEAD_DATE"; }
[ -n "$PATH_SHA" ] || { PATH_SHA="local"; PATH_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)"; }

# ---------------------------------------------------------------- 2. compare, copy what differs, delete what vanished
log "hashing source and mirror"
sums_of "$SRC" > "$WORK/new.sums"
[ -s "$WORK/new.sums" ] || die "source tree is empty — refusing to wipe the mirror"
sums_of "$MIRROR_DIR" > "$WORK/cur.sums"
read -r N_ADD N_CHG N_DEL N_TOTAL < <(python3 "$HELPER" diff --old "$WORK/cur.sums" --new "$WORK/new.sums" --out-dir "$WORK")
log "mirror vs source: $N_ADD to add, $N_CHG to update, $N_DEL to delete ($N_TOTAL files upstream)"

mkdir -p "$MIRROR_DIR"
if [ -s "$WORK/copy.list" ]; then
  if command -v rsync >/dev/null 2>&1; then
    rsync -rc --from0 --files-from="$WORK/copy.list0" "$SRC/" "$MIRROR_DIR/"
  elif command -v tar >/dev/null 2>&1; then
    tar -C "$SRC" --null -T "$WORK/copy.list0" -cf - | tar -C "$MIRROR_DIR" --no-same-owner -xf -
  else
    while IFS= read -r f; do mkdir -p "$MIRROR_DIR/$(dirname "$f")"; cp -f -- "$SRC/$f" "$MIRROR_DIR/$f"; done < "$WORK/copy.list"
  fi
fi
# Only files this script mirrored earlier (listed in the published SHA256SUMS) are deleted when upstream drops them.
# Anything else found inside the mirror was put there by someone else: stop instead of destroying it.
if [ -s "$WORK/delete.list" ]; then
  if [ -f "$SUMS" ]; then sed -e 's/^[0-9a-f]*  //' "$SUMS" | LC_ALL=C sort > "$WORK/known.list"; else : > "$WORK/known.list"; fi
  LC_ALL=C sort "$WORK/delete.list" | LC_ALL=C comm -23 - "$WORK/known.list" > "$WORK/foreign.list"
  if [ -s "$WORK/foreign.list" ] && [ "${PRUNE_UNKNOWN:-0}" != 1 ]; then
    head -n 20 "$WORK/foreign.list" >&2
    die "$(wc -l < "$WORK/foreign.list" | tr -d ' ') file(s) inside $MIRROR_DIR are neither upstream nor previously mirrored. Move them out of the mirror, or re-run with PRUNE_UNKNOWN=1 to delete them."
  fi
  while IFS= read -r f; do [ -n "$f" ] && rm -f -- "$MIRROR_DIR/$f"; done < "$WORK/delete.list"
fi
find "${MIRROR_DIR:?}" -depth -type d -name "$EXCLUDE_NAME" -exec rm -rf -- {} +
find "$MIRROR_DIR" -mindepth 1 -type d -empty -delete

# ---------------------------------------------------------------- 3. prove the mirror is byte-identical to the source
sums_of "$MIRROR_DIR" > "$WORK/after.sums"
cmp -s "$WORK/new.sums" "$WORK/after.sums" || die "mirror differs from source after copying (see: diff of sha256 lists)"
log "mirror verified: $N_TOTAL files byte-identical to $SOURCE_REPO@${PATH_SHA:0:12}"

# ---------------------------------------------------------------- 4. provenance + changelog (vs. the previously published sums)
SYNCED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
PREV="$WORK/prev.sums"; : > "$PREV"
if [ -f "$SOURCE_JSON" ] && [ -f "$SUMS" ]; then cp "$SUMS" "$PREV"; fi   # no SOURCE.json yet = first sync: everything is "added"
python3 "$HELPER" source --out "$SOURCE_JSON" --repo "$SOURCE_REPO" --ref "$SOURCE_REF" --commit "$PATH_SHA" --commit-date "$PATH_DATE" \
  --path "$SOURCE_PATH" --head "$HEAD_SHA" --head-date "$HEAD_DATE" --tree "$TREE" --synced-at "$SYNCED_AT"
mkdir -p "$INDEX_DIR"
python3 "$HELPER" add --old "$PREV" --new "$WORK/new.sums" --commit "$PATH_SHA" --commit-date "$PATH_DATE" --synced-at "$SYNCED_AT" --out "$CHANGELOG"

# ---------------------------------------------------------------- 5. rebuild the generated indexes
if [ "${SKIP_BUILD:-0}" = 1 ]; then log "SKIP_BUILD=1 — indexes not rebuilt"; exit 0; fi
python3 "$ROOT/scripts/build_index.py"
if [ "${SKIP_SEARCH:-0}" != 1 ] && [ -f "$ROOT/scripts/build_search.mjs" ]; then
  command -v node >/dev/null || die "node is required for scripts/build_search.mjs"
  (cd "$ROOT" && node scripts/build_search.mjs)
fi
log "done"
