# Request to release-ops from sync — A10d-09 and A10e-12: let the source watch fetch and count data changes

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## Why

`scripts/ops/watch_source.sh` only runs `git ls-remote`: the new commit is never fetched, so the two "look at what
changed first" commands of HANDOFF §3 step 7 and §4.3 fail (`bad revision`) or print nothing (`HEAD origin/main`,
because `origin/main` is still the old commit) — which reads as "no data change, no sync needed" (A10d-09). And the
watch ends on every commit, also on commits that touch only `reports/` or `registry/`; the source's commit subject is
no guide ("0 new KG outputs" for a commit that added 44 letter extractions: its counter counts verse files only,
A10e-12).

## Suggested file (whole; 30 lines)

```bash
#!/bin/bash
# Wait until the source repository (zelarhq/kkce-kg-poc, branch main) has commits that change data/stage3 or
# data/stage4 compared with the clone's checked-out commit (the one the mirrors were synced from); then print, per
# stage, how many files were added / changed / deleted, and exit. Commits that touch neither folder are reported and
# the watch goes on. The source's commit subject is no guide (its "new KG outputs" counts verse files only).
# Only fetches into the clone: never moves its branch (scripts/ops/sync_source.sh does that), never pushes.
#   SOURCE_DIR=../kkce-kg-poc bash scripts/ops/watch_source.sh [seconds between checks, default 420]
P="${SOURCE_DIR:?set SOURCE_DIR to your clone of zelarhq/kkce-kg-poc}"; EVERY="${1:-420}"
base=$(git -C "$P" rev-parse HEAD) || exit 1
seen=$base
echo "watching for a data change from ${base:0:9} ($(date -u +%H:%M) UTC)"
while :; do
  if git -C "$P" fetch -q origin main 2>/dev/null && new=$(git -C "$P" rev-parse FETCH_HEAD) && [ "$new" != "$seen" ]; then
    seen=$new
    counts=$(git -C "$P" diff --name-status --no-renames "$base" "$new" -- data/stage3 data/stage4 |
      awk '{ split($2, p, "/"); n[p[2] " " substr($1, 1, 1)]++ } END { for (k in n) print k, n[k] }' | sort)
    if [ -n "$counts" ]; then
      echo "SOURCE MOVED: ${base:0:9} -> ${new:0:9} at $(date -u +%H:%M:%S) UTC — data changed, sync needed:"
      echo "$counts" | awk '{ w = ($2 == "A") ? "added" : ($2 == "D") ? "deleted" : "changed"; printf "  %s: %s %s\n", $1, $3, w }'
      echo "  details: git -C $P diff --stat $base $new -- data/stage3 data/stage4"
      exit 0
    fi
    echo "source at ${new:0:9} ($(date -u +%H:%M) UTC): no data change under data/stage3 or data/stage4 — still watching"
  fi
  sleep "$EVERY"
done
```

Checked by the sync builder on a scratch clone only (not on the real one): a commit touching only `reports/` →
"no data change … still watching"; a commit adding 2 and changing 1 stage 4 file → `stage4: 2 added`,
`stage4: 1 changed`, exit 0.

HANDOFF §3 step 7 and §4.3 can then say just "run the watch; it prints what changed" (docs-records is asked in
`requests/docs-records--sync--A10d-09.md`).

## Answer

**Done (06:54 UTC)** — your file, with two additions: counts per folder (`stage4/kg_extracted_v10_letters: 44 added` — the waiting letters arriving — and `(a NEW folder)` when the folder did not exist, e.g. stage 4 for the songs: review A6b-15), and every check writes `<UTC time> <source head>` to `$LOCK_DIR/source-watch.txt` (when the source was last looked at). Tested on scratch repositories: a commit touching only `reports/` → "no data change … still watching"; then a commit changing a stage 3 file, adding a letter extraction and a new stage-4 folder → the three lines, exit 0.
