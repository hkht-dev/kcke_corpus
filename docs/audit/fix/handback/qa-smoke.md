# qa-smoke — hand-back (running record)

Package: page test (`scripts/qa/smoke.mjs`), probes (`serve.mjs`, `shots.cjs`, `phone_overflow.cjs`,
`design_routes.cjs`, `chunkgraph.py`, `liveprobe.cjs`), `tsconfig*.json`, `package.json`.
Scratch: /tmp/claude-0/s/770239987828/scratchpad/w5/qa-smoke · ports 5366 (QA server, mine), 5367.

## State (06:42 UTC)
- Installed in the repository: new `scripts/qa/smoke.mjs`, new `scripts/qa/phone_overflow.cjs`, `liveprobe.cjs`
  (default output outside the checkout), `design_routes.cjs` (`phoneKnown` notes), new checks
  `scripts/qa/{budgets.mjs,budgets.json,design_rules.mjs,design_rules.baseline.json,doclint.py,a11y.mjs,
  tsc_strict.mjs,tsc_strict.baseline.json}`, `tsconfig.strict.json`, package.json scripts `test:smoke`, `test:phone`,
  `test:budgets`, `test:a11y`, `test:design`, `test:docs`, `typecheck:strict` (all earlier scripts kept; no new
  dependency).
- Foreign edit: `src/components/NotFound.tsx` — `data-page="not-found"` on the not-found screen (one attribute; the
  error screen already carries `data-error` / `data-updating`).
- Requests written: `qa-flows--qa-smoke--A6a-16.md`. Answered: `qa-smoke--release-ops--A10d-10.md` (done).
- Running: full smoke on a fresh build of the working tree (06:34), then the phone check and a phone smoke pass in
  light and sepia; then budgets (`--write`) and the accessibility baseline.

## Facts found so far
- Unknown ids: /places/<unknown>, /songs/books/<unknown>, /songs/authors/<unknown> and /embed/verse/<unknown> showed
  no heading on the build of 05:57 (design-ui has since given the place page `NotFoundState`, A9a-12).
- Reading pages keep skeletons and `aria-busy` below the fold (sections that load when scrolled to): a loading sign
  counts only when it is on screen.
- Route tables hold 90 patterns (songs added /songs/ragas, /songs/ragas/:id, /songs/moods/:id; pipeline added /stage4
  and /stage4/:kind during this work — both caught by the new coverage check).
- On a machine with load 45–85, /search?q=surrender and /knowledge/instructions take 25–30 s to settle: a load that
  only ran out of time gets a second, longer try at the end of the run (reported as slow).
- Stricter type check (tsconfig.strict.json): 1,750 errors in 144 files at 06:36 (1,697 at 05:40: builders' edits);
  noUnusedLocals alone: 5 + 2 implicit returns, all in files other builders are editing now.
- Documents check: 3 stale counts left in docs/RELEASING.md (49 flows, 74 addresses) after calibration (paths of
  other repositories, dated history and quoted output are not reported).
- Design rules: 198 hits in 72 files (baseline); share pictures drawn with html-to-image are exempt from tiny text.
