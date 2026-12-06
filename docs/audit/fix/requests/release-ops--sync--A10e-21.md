# Request to release-ops from sync — A10e-21: a correction from the source is not a fault

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## Why

`scripts/ops/sync_source.sh` lines 23–24 print the number of stage 3 files that git sees as modified and say
"want 0" — but a file the source team corrected is exactly such a file (the three talk files of 5 Dec would have
raised it). The comparison that must be 0 is mirror vs source, and `scripts/verify_mirror.py` (line 22) already does
it; `scripts/sync_corpus.sh` itself re-reads every mirrored file after copying and stops before recording anything if
one differs from the source.

## What the sync now prints (done)

The end of `scripts/sync_corpus.sh` is a summary from the line `[sync] ---- summary` on: per stage the counts, every
changed / removed path (the first 8 with the count of the rest; every path in the changelog's detail file
`public/index/changes/<stage>-<time>.json`),
what happened to the ids inside changed files (renamed, withdrawn, re-assigned, moved — A10e-04) and the privacy
counts. A refusal (unknown top-level folder, mass deletion, older source, personal data with `PRIVACY_STRICT=1`)
exits with status 2 and changes nothing.

## Suggested change (lines 19 and 23–24)

```bash
  echo "== sync"
  rc=0; STAGES="3 4" SOURCE_DIR="$P" SKIP_BUILD=1 bash scripts/sync_corpus.sh > "$L/sync.log" 2>&1 || rc=$?
  grep -E '^\[sync\] (REFUSED|ERROR)' "$L/sync.log" || true
  sed -n '/---- summary/,$p' "$L/sync.log"
  case "$rc" in
    0) ;;
    2) echo "the sync refused: nothing was changed — the reason is above ($L/sync.log)"; exit 2 ;;
    *) echo "the sync failed (exit $rc) — $L/sync.log"; exit "$rc" ;;
  esac
```

and delete the two "stage 3 untouched? … want 0" lines (the "verify the mirrors" step stays: that is the check that
must report no difference). If you keep a line about it: "files changed upstream are listed in the summary above;
look at what changed in them before releasing".

## Answer

**Done (06:53 UTC)** as suggested: `scripts/ops/sync_source.sh` writes the sync's output to `$LOCK_DIR/sync.log`, prints REFUSED/ERROR lines and the summary, stops with exit 2 on a refusal and with the sync's code on a failure; the two "stage 3 untouched? … want 0" lines are replaced by a comment (a corrected text is a changed file by design; the summary lists them; verify_mirror is the check that must find no difference).
