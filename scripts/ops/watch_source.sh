#!/bin/bash
# Wait until the source repository (zelarhq/kkce-kg-poc, branch main) has commits that change data/stage3 or
# data/stage4 compared with the clone's checked-out commit (the one the mirrors were synced from); then print, per
# folder, how many files were added / changed / deleted — a folder that is new (e.g. stage 4 for the songs) is marked
# so, and new files under stage4/kg_extracted_v10_letters are the waiting letters arriving — and exit. Commits that
# touch neither folder are reported and the watch goes on. The source's commit subject is no guide (its "new KG
# outputs" counts verse files only). Only fetches into the clone: never moves its branch (scripts/ops/sync_source.sh
# does that), never pushes.
#   SOURCE_DIR=../kkce-kg-poc bash scripts/ops/watch_source.sh [seconds between checks, default 420]
# Each check also writes "<UTC time> <source head>" to $LOCK_DIR/source-watch.txt (when the source was last looked at).
P="${SOURCE_DIR:?set SOURCE_DIR to your clone of zelarhq/kkce-kg-poc}"; EVERY="${1:-420}"
L="${LOCK_DIR:-${TMPDIR:-/tmp}}"; mkdir -p "$L" 2>/dev/null || true
base=$(git -C "$P" rev-parse HEAD) || exit 1
seen=$base
echo "watching for a data change from ${base:0:9} ($(date -u +%H:%M) UTC)"
while :; do
  if git -C "$P" fetch -q origin main 2>/dev/null && new=$(git -C "$P" rev-parse FETCH_HEAD); then
    echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $new" > "$L/source-watch.txt" 2>/dev/null || true
    if [ "$new" != "$seen" ]; then
      seen=$new
      counts=$(git -C "$P" diff --name-status --no-renames "$base" "$new" -- data/stage3 data/stage4 |
        awk '{ split($2, p, "/"); n[p[2] "/" p[3] " " substr($1, 1, 1)]++ } END { for (k in n) print k, n[k] }' | sort)
      if [ -n "$counts" ]; then
        echo "SOURCE MOVED: ${base:0:9} -> ${new:0:9} at $(date -u +%H:%M:%S) UTC — data changed, sync needed:"
        echo "$counts" | while read -r folder kind n; do
          w=$([ "$kind" = A ] && echo added || { [ "$kind" = D ] && echo deleted || echo changed; })
          git -C "$P" cat-file -e "$base:data/$folder" 2>/dev/null && isnew="" || isnew=" (a NEW folder)"
          echo "  $folder: $n $w$isnew"
        done
        echo "  details: git -C $P diff --stat $base $new -- data/stage3 data/stage4"
        exit 0
      fi
      echo "source at ${new:0:9} ($(date -u +%H:%M) UTC): no data change under data/stage3 or data/stage4 — still watching"
    fi
  fi
  sleep "$EVERY"
done
