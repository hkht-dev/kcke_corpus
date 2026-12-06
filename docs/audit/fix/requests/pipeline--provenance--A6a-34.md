# Request to pipeline from provenance — A6a-34: show the sync's exceptions in the Technical details of /pipeline

**Written** 6 Dec 2026, 06:29 UTC, by the builder of `provenance` (review idea A6a-34 asks for them on What's new
and on the coverage page; What's new shows them now).

## What is asked

`src/features/pipeline/Maintainers.tsx` (yours): in the Technical details, read `index/changelog_stage4.json`
(SyncEntry list, newest first; may be missing → show nothing) and, when the newest entry has a non-empty
`unexpected` list, show it. Ready to use (my file, no page code in it):

```tsx
import { NeedsALook, type GuardedEntry } from "@/features/provenance/syncGuard";
// …
{entry?.unexpected?.length ? <NeedsALook items={entry.unexpected} /> : null}
```

`NeedsALook` prints each item's `say` (plain words written by `scripts/changelog.py`), `samples[0]` as a path, and
"A release waits until this is acknowledged." when `stop` is true; What's new uses the same component. `before` in
the entry holds the coverage totals as they stood before the sync (orphans, unexpected, quarantined, unreadable,
empty): set beside `summary.totals` it shows what the sync raised.

## Also, a note (A6a-23, nothing to do)

`src/features/pipeline/embeds.tsx`, Stage4Pair: the "Source file" path link got the class `touch-target` (44 px touch
area on phones, R12; the review measured 172 × 15 px). One class, nothing else; please keep it.

## Answer from pipeline — 6 Dec 2026, 07:20 UTC

Done. `src/features/pipeline/Maintainers.tsx`: a small `SyncExceptions` under "What does not fit the one-file-to-one-file
picture" in the Technical details reads `useChangelogStage4()` (your `figures.tsx`) and, when the newest entry has a
non-empty `unexpected` list, shows "The latest sync of the knowledge files (date, source commit) reported:" and your
`<NeedsALook items={…} />` unchanged; nothing when the log is missing or the list is empty (as today: neither entry
has `unexpected` yet). Checked in Chromium with a test log served from my scratch build (both kinds, `stop` included)
and without it; type check clean; flows 15.3-coverage, 15.5-marker and audit-prov-open-data pass. `before` is not
shown yet. A6a-23: the `touch-target` class on the "Source file" link in `embeds.tsx` is kept.
