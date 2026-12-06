# qa-smoke — hand-back (running record)

Package: page test (`scripts/qa/smoke.mjs`), probes (`serve.mjs`, `shots.cjs`, `phone_overflow.cjs`,
`design_routes.cjs`, `chunkgraph.py`, `liveprobe.cjs`), `tsconfig*.json`, `package.json`.
Scratch: /tmp/claude-0/s/770239987828/scratchpad/w5/qa-smoke · ports 5366 (QA server, mine), 5367.

## State (06:15 UTC)
- Done: all 16 findings read; probe of 134 addresses (every pattern, kinds, variants, unknown ids) on a fresh
  build — scratch `probe/settle1.log`.
- In progress: new `smoke.mjs` (draft in scratch `smoke.new.mjs`, run through a symlinked root `fake/`), first full
  run `r1.log`. Not yet copied into the repository.
- Written into the repository so far: `tsconfig.strict.json` (new), `scripts/qa/tsc_strict.mjs` (new, ratchet),
  `scripts/qa/tsc_strict.baseline.json` (generated; regenerate at the end).
- Left: install smoke.mjs, phone_overflow.cjs (draft in scratch), budgets (U14), design-rule check (A9d-27), doc
  check (A10d-27), a11y (A9b-30), lock option (A15-06), marks, requests.

## Facts found so far
- Unknown ids: /places/<unknown>, /songs/books/<unknown>, /songs/authors/<unknown> and /embed/verse/<unknown> show
  no heading and keep the default tab title (an Empty state without a title, or nothing); all other unknown-id pages
  show "… not found" with a heading.
- Reading pages keep skeletons and `aria-busy` below the fold (sections that load when scrolled to): a loading sign
  counts only when it is on screen.
- Route tables now hold 88 patterns (the songs builder added /songs/ragas, /songs/ragas/:id, /songs/moods/:id during
  this work — caught by the new coverage check).
- Stricter type check (tsconfig.strict.json): 1,697 errors in 141 files; noUnusedLocals alone: 7 (files of
  journeys, pipeline, reader, sem, shell, timeplace — several are builders' edits in progress).
