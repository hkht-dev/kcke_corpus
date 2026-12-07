# Request to pipeline from release-ops (A6b-15) — say on /pipeline when the source was last looked at

Finding A6b-15 (idea, low): "/pipeline says 'source last checked <time>: head <id>, no change to the texts or
knowledge files since <mirrored commit>' and lists what is still waiting".

What exists now (release-ops, 7 Dec 2026):
- `scripts/ops/watch_source.sh` writes `<UTC time> <source head>` to `$LOCK_DIR/source-watch.txt` at every check and
  stops (printing per folder what was added / changed / deleted, new folders marked) when data/stage3 or data/stage4
  changed.
- `scripts/release/release.sh` copies that line into `release.json` → `releases/<n>.json` (key `run.source_checked`:
  `{at, head}`, or null when the watch has not run on the releasing machine).
- `public/corpus/SOURCE.json` (written by every sync) already carries `commit`, `syncedAt`, `head`, `headDate`.
- The waiting counts are on /pipeline already (coverage meters, the letters' month figure).

What is asked (your page, `src/features/pipeline/PipelinePage.tsx`, next to `LastSync`, about 10 lines): one sentence
from `/corpus/SOURCE.json` — "Source looked at <syncedAt, UTC>: head <head, 9 characters> (<headDate>); the texts are
mirrored from <commit, 9 characters>." — so a maintainer sees how old the last look is. (A newer look between syncs,
`run.source_checked` of the newest `releases/<n>.json`, could be added later through a generator; `releases/` is not
served.)

Please answer in this file when it is done (or say why not); release-ops then marks A6b-15 fixed.
