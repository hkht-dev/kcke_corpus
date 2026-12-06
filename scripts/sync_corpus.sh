#!/usr/bin/env bash
# Mirror the corpus of the source repository byte-for-byte and rebuild everything that is generated from it.
#
#   stage 3 (the texts)            data/stage3 → public/corpus/stage3
#                                  provenance public/corpus/SOURCE.json · checksums public/index/SHA256SUMS.txt
#                                  changelog  public/index/changelog.json (+ public/index/changes/stage3-<time>.json)
#   stage 4 (AI-extracted graph)   data/stage4 → data/stage4
#                                  provenance data/SOURCE_stage4.json · checksums data/stage4.SHA256SUMS.txt
#                                  changelog  public/index/changelog_stage4.json (+ public/index/changes/stage4-<time>.json)
#                                  quarantine data/stage4_quarantine.json (names, sizes, reasons of upstream's _quarantine)
#   both                           privacy report public/index/privacy.json (where personal data sits — never a value)
#
#   bash scripts/sync_corpus.sh              both stages, then every stale builder (scripts/build_all.py)
#   STAGES=4 bash scripts/sync_corpus.sh     one stage only (scripts/sync_stage3.sh = STAGES=3)
#
#   SOURCE_REPO        owner/name on GitHub                  (default zelarhq/kkce-kg-poc)
#   SOURCE_REF         branch or tag                         (default main)
#   SOURCE_REPO_TOKEN  token with read access to the repo    (optional for public repos)
#   SOURCE_DIR         use this local clone/directory instead of fetching (its working tree is mirrored)
#   SOURCE_URL         override the clone URL (e.g. file:///path/to/clone, for tests)
#   SOURCE_PATH        stage-3 directory inside the repo     (default data/stage3)
#   STAGE4_PATH        stage-4 directory inside the repo     (default data/stage4)
#   SYNC_EXCLUDE       name pattern of working folders that are not mirrored, at any depth (default "_*": upstream
#                      keeps archives, repair backups and quarantined files in lectures/_archive, _repair_backup,
#                      _quarantine …; they are not corpus content)
#   Only known collections come in: every top-level folder of a stage must be listed in KNOWN_FOLDERS in
#   scripts/mirror_tool.py ("mirror" or "skip"). An unknown one stops the run before anything is copied (exit 2) —
#   a new kind of content needs the owner's decision first. There is deliberately no switch that bypasses the list.
#   FORCE=1            skip the "up to date" shortcuts and compare every file
#   CHECK_ONLY=1       only run the cheap checks and say which stages need a sync (writes stale=/stages= to $GITHUB_OUTPUT)
#   PRUNE_UNKNOWN=1    also delete files found in a mirror that were never mirrored from upstream
#   ALLOW_MASS_DELETE=1  let one run delete more than a quarter of a mirror, more than 5 % of one collection, or every
#                      file of a folder (a collection leaving or being renamed upstream)
#   ALLOW_OLDER=1      accept a source whose commit is older than the one the mirror records
#   PRIVACY_STRICT=1   stop (exit 2, nothing placed) when new or changed files hold personal or secret data that
#                      scripts/privacy_allow.json does not accept — set by the unattended workflow. Without it the
#                      files are mirrored unchanged and the cases are reported (PRIVACY_REPORT).
#   PRIVACY_FULL=1     scan every file of the synced stages, not only what arrived (the first run does this by itself)
#   PRIVACY_REPORT     the report (default $INDEX_DIR/privacy.json; "-" = no privacy check) · PRIVACY_ALLOW (accepted cases)
#   SKIP_BUILD=1       mirror + records only;  SKIP_SEARCH=1 skips scripts/build_search.mjs;  FORCE_BUILD=1 rebuilds all
#   Output locations (tests): OUT_ROOT moves everything below another root; or one by one with
#   MIRROR_DIR, SOURCE_JSON, INDEX_DIR (stage 3) · STAGE4_DIR, STAGE4_SOURCE_JSON, STAGE4_SUMS, STAGE4_CHANGELOG,
#   STAGE4_QUARANTINE · KG_DIR, PAGEFIND_DIR (both default to folders next to INDEX_DIR).
#   A run that would write partly into this checkout and partly elsewhere is refused (ALLOW_MIXED=1 overrides): a test
#   that redirects the stage-3 folders must not mirror stage 4 into the checkout's data/stage4.
#
# Exit status: 0 done · 1 failed · 2 refused (unknown folder, unknown files, mass deletion, older source, personal data
# with PRIVACY_STRICT=1) — after a refusal no mirror and no record was changed.
#
# A mirror is never edited: files are only ever written from the source or deleted when the source deleted them
# (and only if this script put them there), and the result is verified against the source before anything is recorded.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_ROOT="${OUT_ROOT:-$ROOT}"
STAGES="${STAGES:-3 4}"
SOURCE_REPO="${SOURCE_REPO:-zelarhq/kkce-kg-poc}"
SOURCE_REF="${SOURCE_REF:-main}"
SOURCE_REF="${SOURCE_REF#refs/heads/}"
STAGE3_PATH="${SOURCE_PATH:-data/stage3}"; STAGE3_PATH="${STAGE3_PATH%/}"
STAGE4_PATH="${STAGE4_PATH:-data/stage4}"; STAGE4_PATH="${STAGE4_PATH%/}"
EXCLUDE_NAME="${SYNC_EXCLUDE:-_*}"
MIRROR_DIR="${MIRROR_DIR:-$OUT_ROOT/public/corpus/stage3}"
SOURCE_JSON="${SOURCE_JSON:-$(dirname "$MIRROR_DIR")/SOURCE.json}"
INDEX_DIR="${INDEX_DIR:-$OUT_ROOT/public/index}"
STAGE4_DIR="${STAGE4_DIR:-$OUT_ROOT/data/stage4}"
STAGE4_SOURCE_JSON="${STAGE4_SOURCE_JSON:-$(dirname "$STAGE4_DIR")/SOURCE_stage4.json}"
STAGE4_SUMS="${STAGE4_SUMS:-$(dirname "$STAGE4_DIR")/stage4.SHA256SUMS.txt}"
STAGE4_CHANGELOG="${STAGE4_CHANGELOG:-$INDEX_DIR/changelog_stage4.json}"
STAGE4_QUARANTINE="${STAGE4_QUARANTINE:-$(dirname "$STAGE4_DIR")/stage4_quarantine.json}"
PRIVACY_REPORT="${PRIVACY_REPORT:-$INDEX_DIR/privacy.json}"
KG_DIR="${KG_DIR:-$(dirname "$INDEX_DIR")/kg}"
PAGEFIND_DIR="${PAGEFIND_DIR:-$(dirname "$INDEX_DIR")/pagefind}"
FORCE="${FORCE:-0}"
export OUT_ROOT MIRROR_DIR SOURCE_JSON INDEX_DIR STAGE4_DIR STAGE4_SOURCE_JSON STAGE4_SUMS KG_DIR PAGEFIND_DIR

log() { printf '[sync] %s\n' "$*"; }
die() { printf '[sync] ERROR: %s\n' "$*" >&2; exit 1; }
refuse() { printf '[sync] REFUSED: %s\n' "$*" >&2; exit 2; }
recorded() { python3 "$ROOT/scripts/changelog.py" get --file "$1" --key "$2"; }
# "yes" when a SOURCE json is in the present format (counts, what was left out, verified, UTC dates); an older record
# makes the stage "stale" once, so that the next run rewrites it — no mirrored file is touched by that
record_current() {
  python3 -c 'import sys
sys.path.insert(0, sys.argv[2])
import mirror_tool as M
print("yes" if M.record_is_current(M.load_json(sys.argv[1])) else "no")' "$1" "$ROOT/scripts"
}

command -v python3 >/dev/null || die "python3 is required"
command -v git >/dev/null || die "git is required"
# names that reach git and the GitHub API come from workflow inputs and dispatch payloads: plain names only
case "$SOURCE_REF" in ""|-*|*..*|*[!A-Za-z0-9._/-]*) die "SOURCE_REF '$SOURCE_REF' is not a plain branch or tag name";; esac
case "$SOURCE_REPO" in [A-Za-z0-9]*/[A-Za-z0-9._-]*) ;; *) die "SOURCE_REPO '$SOURCE_REPO' is not owner/name";; esac
case "$SOURCE_REPO" in *..*|*/*/*|*[!A-Za-z0-9._/-]*) die "SOURCE_REPO '$SOURCE_REPO' is not owner/name";; esac
for p in "$STAGE3_PATH" "$STAGE4_PATH"; do
  case "$p" in ""|-*|/*|*..*|*[!A-Za-z0-9._/-]*) die "source path '$p' is not a plain folder inside the repository";; esac
done

# per-stage settings → S_NAME S_PATH S_MIRROR S_JSON S_SUMS S_LOG S_NOTE S_QUAR
stage_config() {
  case "$1" in
    3) S_NAME=stage3; S_PATH="$STAGE3_PATH"; S_MIRROR="$MIRROR_DIR"; S_JSON="$SOURCE_JSON"
       S_SUMS="$INDEX_DIR/SHA256SUMS.txt"; S_LOG="$INDEX_DIR/changelog.json"; S_NOTE=""; S_QUAR="" ;;
    4) S_NAME=stage4; S_PATH="$STAGE4_PATH"; S_MIRROR="$STAGE4_DIR"; S_JSON="$STAGE4_SOURCE_JSON"
       S_SUMS="$STAGE4_SUMS"; S_LOG="$STAGE4_CHANGELOG"; S_QUAR="$STAGE4_QUARANTINE"
       S_NOTE="AI-extracted knowledge-graph files, pending review. Mirrored byte-for-byte; never edited here." ;;
    *) die "unknown stage '$1' (STAGES may contain 3 and 4)" ;;
  esac
}

# is a stage up to date by the cheap test? $1 = the commit or head found upstream, $2 = the record key it is compared with
cheap_up_to_date() {
  [ "$FORCE" != 1 ] && [ -n "$1" ] && [ "$1" = "$(recorded "$S_JSON" "$2")" ] && [ -f "$S_SUMS" ] \
    && [ "$(record_current "$S_JSON")" = yes ]
}

# before anything is copied: every top-level folder of every stage of this run must be a known collection
preflight() {
  local rc=0
  python3 "$ROOT/scripts/mirror_tool.py" folders --name "$S_NAME" --path "$S_PATH" --exclude "$EXCLUDE_NAME" "$@" || rc=$?
  if [ "$rc" = 2 ]; then refuse "$S_NAME: unknown top-level folder upstream — nothing was copied (the reason is above)"; fi
  if [ "$rc" != 0 ]; then die "$S_NAME: could not list the source folders (exit $rc)"; fi
}

# hand one stage to mirror_tool.py (compare, download what differs, check, verify, record); extra arguments say where the source is
run_stage() {
  local args=(stage --name "$S_NAME" --path "$S_PATH" --mirror "$S_MIRROR" --source-json "$S_JSON" --sums "$S_SUMS"
              --changelog "$S_LOG" --repo "$SOURCE_REPO" --ref "$SOURCE_REF" --exclude "$EXCLUDE_NAME"
              --status "$WORK/$S_NAME.status" "$@")
  if [ "$FORCE" = 1 ]; then args+=(--force); fi
  if [ "${PRUNE_UNKNOWN:-0}" = 1 ]; then args+=(--prune-unknown); fi
  if [ "${ALLOW_MASS_DELETE:-0}" = 1 ]; then args+=(--allow-mass-delete); fi
  if [ "${ALLOW_OLDER:-0}" = 1 ]; then args+=(--allow-older); fi
  if [ -n "$S_NOTE" ]; then args+=(--note "$S_NOTE"); fi
  if [ -n "$S_QUAR" ]; then args+=(--quarantine-record "$S_QUAR"); fi
  if [ "$PRIVACY_REPORT" != "-" ]; then
    args+=(--privacy "$PRIVACY_REPORT")
    if [ "${PRIVACY_STRICT:-0}" = 1 ]; then args+=(--privacy-strict); fi
    if [ "${PRIVACY_FULL:-0}" = 1 ]; then args+=(--privacy-full); fi
    if [ -n "${PRIVACY_ALLOW:-}" ]; then args+=(--privacy-allow "$PRIVACY_ALLOW"); fi
  fi
  local rc=0
  python3 "$ROOT/scripts/mirror_tool.py" "${args[@]}" || rc=$?
  if [ "$rc" = 2 ]; then refuse "$S_NAME was not synchronised — nothing was changed (the reason is above)"; fi
  if [ "$rc" != 0 ]; then die "$S_NAME was not synchronised (mirror_tool exit $rc)"; fi
  DONE="$DONE $S_NAME"
}

# what this run brought in, in one block at the end (corrections from the source are normal: they are listed, not flagged)
summary() {
  [ -n "$DONE" ] || return 0
  python3 - "$WORK" $DONE <<'PY'
import json, os, sys
work, names = sys.argv[1], sys.argv[2:]
print("[sync] ---- summary")
for n in names:
    try:
        s = json.load(open(os.path.join(work, n + ".status"), encoding="utf-8"))
    except (OSError, ValueError):
        continue
    if s.get("upToDate"):
        print("[sync] %s: up to date (%d files)" % (n, s.get("total", 0)))
        continue
    print("[sync] %s: %d added, %d changed upstream, %d removed upstream — %d files, verified" % (
        n, s.get("added", 0), s.get("updated", 0), s.get("removed", 0), s.get("total", 0)))
    for key, label in (("changedPaths", "changed"), ("removedPaths", "removed")):
        rows = s.get(key) or []
        if rows:
            more = s.get("updated" if key == "changedPaths" else "removed", len(rows)) - min(len(rows), 8)
            print("[sync]   %s: %s%s" % (label, ", ".join(rows[:8]), " … (%d more)" % more if more > 0 else ""))
    ids = s.get("ids") or {}
    if ids.get("filesWithIdChanges"):
        print("[sync]   ids inside changed files: %d renamed, %d withdrawn, %d new, %d re-assigned to another meaning, %d moved "
              "to another file — saved links may point elsewhere; the changelog's detail file lists them" % (
                  ids.get("renamed", 0), ids.get("withdrawn", 0), ids.get("new", 0) - ids.get("renamed", 0),
                  ids.get("reassigned", 0), ids.get("movedBetweenFiles", 0)))
    pk = s.get("privacy") or {}
    if pk:
        print("[sync]   privacy (new and changed files, values never shown): %s" % ", ".join("%s %d" % kv for kv in pk.items()))
PY
}

WORK="$(mktemp -d "${TMPDIR:-/tmp}/corpus-sync.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
for s in $STAGES; do stage_config "$s"; done   # validate STAGES early
TODO=""
DONE=""

# ---------------------------------------------------------------- a run is entirely real or entirely redirected
# Every location this run writes is either the checkout's own or none of them is.
if [ "${CHECK_ONLY:-0}" != 1 ] && [ "${ALLOW_MIXED:-0}" != 1 ]; then
  LOCS=()   # triples: name, location, the checkout's own location
  for s in $STAGES; do
    case "$s" in
      3) LOCS+=(MIRROR_DIR "$MIRROR_DIR" "$ROOT/public/corpus/stage3" SOURCE_JSON "$SOURCE_JSON" "$ROOT/public/corpus/SOURCE.json"
                INDEX_DIR "$INDEX_DIR" "$ROOT/public/index") ;;
      4) LOCS+=(STAGE4_DIR "$STAGE4_DIR" "$ROOT/data/stage4" STAGE4_SOURCE_JSON "$STAGE4_SOURCE_JSON" "$ROOT/data/SOURCE_stage4.json"
                STAGE4_SUMS "$STAGE4_SUMS" "$ROOT/data/stage4.SHA256SUMS.txt"
                STAGE4_CHANGELOG "$STAGE4_CHANGELOG" "$ROOT/public/index/changelog_stage4.json"
                STAGE4_QUARANTINE "$STAGE4_QUARANTINE" "$ROOT/data/stage4_quarantine.json") ;;
    esac
  done
  if [ "$PRIVACY_REPORT" != "-" ]; then LOCS+=(PRIVACY_REPORT "$PRIVACY_REPORT" "$ROOT/public/index/privacy.json"); fi
  if [ "${SKIP_BUILD:-0}" != 1 ]; then
    LOCS+=(INDEX_DIR "$INDEX_DIR" "$ROOT/public/index" KG_DIR "$KG_DIR" "$ROOT/public/kg")
    if [ "${SKIP_SEARCH:-0}" != 1 ]; then LOCS+=(PAGEFIND_DIR "$PAGEFIND_DIR" "$ROOT/public/pagefind"); fi
  fi
  MIXED="$(python3 -c '
import os, sys
a = sys.argv[1:]
real, moved = [], []
for i in range(0, len(a), 3):
    (real if os.path.realpath(a[i + 1]) == os.path.realpath(a[i + 2]) else moved).append(a[i])
if real and moved:
    print("in the checkout: %s — elsewhere: %s" % (" ".join(dict.fromkeys(real)), " ".join(dict.fromkeys(moved))))
' "${LOCS[@]}")"
  if [ -n "$MIXED" ]; then
    die "this run would write partly into the checkout and partly elsewhere ($MIXED). Set OUT_ROOT to redirect everything, or leave the rest out with STAGES=… / SKIP_BUILD=1 (ALLOW_MIXED=1 overrides)."
  fi
fi

if [ -n "${SOURCE_DIR:-}" ]; then
  # ---------------------------------------------------------------- source = a local clone or plain directory
  IS_GIT=0
  if git -C "$SOURCE_DIR" rev-parse --git-dir >/dev/null 2>&1; then IS_GIT=1; fi
  for s in $STAGES; do
    stage_config "$s"
    [ -d "$SOURCE_DIR/$S_PATH" ] || die "$SOURCE_DIR/$S_PATH does not exist"
    HEAD_SHA=""; HEAD_DATE=""; PATH_SHA=""; PATH_DATE=""; TREE=""
    if [ "$IS_GIT" = 1 ]; then
      HEAD_SHA="$(git -C "$SOURCE_DIR" rev-parse HEAD)"
      HEAD_DATE="$(git -C "$SOURCE_DIR" log -1 --format=%cI HEAD)"
      PATH_SHA="$(git -C "$SOURCE_DIR" log -1 --format=%H HEAD -- "$S_PATH")"
      PATH_DATE="$(git -C "$SOURCE_DIR" log -1 --format=%cI HEAD -- "$S_PATH")"
      TREE="$(git -C "$SOURCE_DIR" rev-parse "HEAD:$S_PATH" 2>/dev/null || true)"
      if [ -n "$(GIT_OPTIONAL_LOCKS=0 git -C "$SOURCE_DIR" status --porcelain -- "$S_PATH" 2>/dev/null | head -n 1)" ]; then
        log "warning: $SOURCE_DIR has uncommitted changes under $S_PATH; mirroring the working tree"
        TREE=""
      fi
    fi
    eval "HSHA_$s=\$HEAD_SHA; HDATE_$s=\$HEAD_DATE; PSHA_$s=\$PATH_SHA; PDATE_$s=\$PATH_DATE; TREE_$s=\$TREE"
    if cheap_up_to_date "$PATH_SHA" commit && [ -n "$TREE" ] && [ "$TREE" = "$(recorded "$S_JSON" tree)" ]; then
      log "$S_NAME: up to date ($S_PATH last touched by ${PATH_SHA:0:12})"
      continue
    fi
    TODO="$TODO $s"
  done
  if [ -n "$TODO" ] && [ "${CHECK_ONLY:-0}" != 1 ]; then
    for s in $TODO; do stage_config "$s"; preflight --src-dir "$SOURCE_DIR/$S_PATH"; done
    for s in $TODO; do
      stage_config "$s"
      eval "HEAD_SHA=\$HSHA_$s; HEAD_DATE=\$HDATE_$s; PATH_SHA=\$PSHA_$s; PATH_DATE=\$PDATE_$s; TREE=\$TREE_$s"
      log "$S_NAME: source is $SOURCE_DIR/$S_PATH @ ${PATH_SHA:0:12}"
      run_stage --src-dir "$SOURCE_DIR/$S_PATH" --commit "$PATH_SHA" --commit-date "$PATH_DATE" \
                --head "$HEAD_SHA" --head-date "$HEAD_DATE" --tree "$TREE"
    done
  fi
else
  # ---------------------------------------------------------------- source = the repository on GitHub (or SOURCE_URL)
  URL="${SOURCE_URL:-https://github.com/$SOURCE_REPO.git}"
  export GIT_TERMINAL_PROMPT=0
  AUTH=()
  if [ -n "${SOURCE_REPO_TOKEN:-}" ]; then
    # pass the token as a header through the environment: never on a command line, never written to disk
    B64="$(printf 'x-access-token:%s' "$SOURCE_REPO_TOKEN" | base64 | tr -d '\n')"
    export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="http.https://github.com/.extraheader" GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $B64"
    AUTH=(-H "Authorization: Bearer $SOURCE_REPO_TOKEN")
  fi
  PSHA_3=""; PDATE_3=""; PSHA_4=""; PDATE_4=""
  # 1a. cheapest check, per stage — ask the API which commit last touched the path (no clone needed)
  for s in $STAGES; do
    stage_config "$s"
    API_SHA=""; API_DATE=""
    if [ -z "${SOURCE_URL:-}" ] && command -v curl >/dev/null 2>&1; then
      API="https://api.github.com/repos/$SOURCE_REPO/commits?path=$S_PATH&sha=$SOURCE_REF&per_page=1"
      if curl -fsSL --max-time 30 ${AUTH[@]+"${AUTH[@]}"} -H "Accept: application/vnd.github+json" "$API" -o "$WORK/api.json" 2>/dev/null; then
        read -r API_SHA API_DATE < <(python3 -c 'import json,sys
try:
    c = json.load(open(sys.argv[1]))[0]; print(c["sha"], c["commit"]["committer"]["date"])
except Exception:
    print("", "")' "$WORK/api.json") || true
      fi
    fi
    eval "PSHA_$s=\$API_SHA; PDATE_$s=\$API_DATE"
    if cheap_up_to_date "$API_SHA" commit; then
      log "$S_NAME: up to date ($S_PATH last touched by ${API_SHA:0:12})"
    else
      TODO="$TODO $s"
    fi
  done
  # 1b. has the branch moved at all since a stage was last mirrored?
  if [ -n "$TODO" ]; then
    if [ -z "${SOURCE_URL:-}" ] && [ -z "${SOURCE_REPO_TOKEN:-}" ]; then
      log "note: SOURCE_REPO_TOKEN is not set — this works only while $SOURCE_REPO is public"
    fi
    HEAD_SHA="$(git ls-remote "$URL" "$SOURCE_REF" | awk 'NR==1{print $1}')" \
      || die "cannot reach $SOURCE_REPO (is SOURCE_REPO_TOKEN set and allowed to read it?)"
    [ -n "$HEAD_SHA" ] || die "ref '$SOURCE_REF' not found in $SOURCE_REPO"
    REST=""
    for s in $TODO; do
      stage_config "$s"
      if cheap_up_to_date "$HEAD_SHA" head; then
        log "$S_NAME: up to date ($SOURCE_REF still at ${HEAD_SHA:0:12})"
      else
        REST="$REST $s"
      fi
    done
    TODO="$REST"
  fi
  # 1c. one shallow, blob-less clone for all stages: a single commit, trees only. mirror_tool.py compares the tree ids
  #     with what was mirrored last time and downloads file contents only for files that are new or different.
  if [ -n "$TODO" ] && [ "${CHECK_ONLY:-0}" != 1 ]; then
    log "fetching $SOURCE_REPO@$SOURCE_REF (trees only)"
    git clone --quiet --depth 1 --filter=blob:none --no-checkout --single-branch --branch "$SOURCE_REF" "$URL" "$WORK/src" \
      || die "clone of $SOURCE_REPO failed"
    HEAD_SHA="$(git -C "$WORK/src" rev-parse HEAD)"
    HEAD_DATE="$(git -C "$WORK/src" log -1 --format=%cI HEAD)"
    for s in $TODO; do stage_config "$s"; preflight --clone "$WORK/src"; done
    for s in $TODO; do
      stage_config "$s"
      eval "PATH_SHA=\$PSHA_$s; PATH_DATE=\$PDATE_$s"
      run_stage --clone "$WORK/src" --commit "$PATH_SHA" --commit-date "$PATH_DATE" --head "$HEAD_SHA" --head-date "$HEAD_DATE"
    done
    rm -rf "$WORK/src"
  fi
fi

if [ "${CHECK_ONLY:-0}" = 1 ]; then
  if [ -n "$TODO" ]; then log "sync needed for stage(s):$TODO"; else log "every mirror is up to date"; fi
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    if [ -n "$TODO" ]; then echo "stale=true" >> "$GITHUB_OUTPUT"; else echo "stale=false" >> "$GITHUB_OUTPUT"; fi
    echo "stages=${TODO# }" >> "$GITHUB_OUTPUT"
  fi
  exit 0
fi
summary

# ---------------------------------------------------------------- rebuild what is generated from the mirrors
if [ "${SKIP_BUILD:-0}" = 1 ]; then log "SKIP_BUILD=1 — generated files not rebuilt"; exit 0; fi
python3 "$ROOT/scripts/build_all.py"
log "done"
