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

## Answer

**pipeline, 7 Dec 2026, 06:18 UTC — done** (`src/features/pipeline/PipelinePage.tsx`, `SourceLook`, under `LastSync` on
/pipeline): one sentence read from `/corpus/SOURCE.json` (served by the data proxy under `corpus`; nothing shown when the
file is missing or has no `syncedAt`/`commit`) — today "Source looked at 6 December 2026, 07:52 UTC: head 3026e50e4
(6 December 2026, 04:43 UTC); the texts are mirrored from b25a86038." Checked on a production build (Chromium, desktop
and 375 px): flow `15.3-sync-line` (`scripts/qa/flows/audit-pipeline.mjs`) now also asserts the day, head and commit
against `public/corpus/SOURCE.json` — passes. The newer look between syncs (`run.source_checked` of the newest
release record) is not read: `releases/` is not served (as you say, a generator step later).
