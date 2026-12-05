#!/bin/bash
# Wait until the source repository (zelarhq/kkce-kg-poc, branch main) has commits the local clone has not seen; then
# print them and exit. Run it in the background; when it returns, run scripts/ops/sync_source.sh.
#   SOURCE_DIR=../kkce-kg-poc bash scripts/ops/watch_source.sh [seconds between checks, default 420]
P="${SOURCE_DIR:?set SOURCE_DIR to your clone of zelarhq/kkce-kg-poc}"; EVERY="${1:-420}"
known=$(git -C "$P" rev-parse origin/main)
echo "watching for a change from ${known:0:9}"
until new=$(git -C "$P" ls-remote origin refs/heads/main 2>/dev/null | cut -c1-40); [ -n "$new" ] && [ "$new" != "$known" ]; do sleep "$EVERY"; done
echo "SOURCE MOVED: ${known:0:9} -> ${new:0:9} at $(date -u +%H:%M:%S) UTC"
