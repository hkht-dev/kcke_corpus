# qa-smoke — hand-back

Package: page test (`scripts/qa/smoke.mjs`), probes (`serve.mjs`, `shots.cjs`, `phone_overflow.cjs`,
`design_routes.cjs`, `chunkgraph.py`, `liveprobe.cjs`), `tsconfig*.json`, `package.json`; roadmap U14.
Scratch: /tmp/claude-0/s/770239987828/scratchpad/w5/qa-smoke · ports 5366, 5367 (my QA server stopped at 07:50; no
process of mine is left running).

## State (final, 07:55 UTC)
16 findings: **fixed 12** (A10a-01, A10a-03, A11-03, A11-04, A11-15, A11-21, A15-08, A6a-16, A9c-16, A9c-18, A9d-27,
A10d-27), **partly 3** (A11-14, A15-06, A9b-30), **deferred 1** (A12-16 → package fidelity: character-for-character
tests). Roadmap **U14 fixed** (speed budgets). What is left of each `partly` is under "For the coordinator".

## What was built (all in the repository)
- **`scripts/qa/smoke.mjs`** (rewritten). 129 addresses open all **90 route patterns**, read from the route tables
  (Site.tsx + every features/**/routes.tsx, the router's own ranking); a pattern no address opens, a sample that
  cannot be found in the indexes, or `--expect N` not met fails the run — the list cannot shrink or forget a page.
  Each page is judged when drawn: its heading (or the not-found screen — `data-page="not-found"` — or the error screen
  — `data-error`/`data-updating`), no loading sign on screen, text unchanged over three looks, no request open (30 s,
  then one longer try at the end for a page that only ran out of time). Fails on: uncaught or console error, failed
  request, error message on the page, loading sign left on screen, raw link markup `[[`, sideways scroll, the
  not-found screen where a page belongs. 13 unknown ids must show the not-found screen or the page's "no such …".
  Options: `--views desktop,mobile` (`--mobile` kept), `--themes`, `--only` (prefix, name, `=X` exact), `--list`,
  `--expect`, `--ready-ms`, `--src DIR` (route tables), `--data DIR` (indexes), `--locked URL` (plants the harness's
  approved reader; a sign-in or access screen in place of the page fails), `--shots`; per address
  `known: { match, why }` excuses exactly one reason of another package's open finding and says when it is no longer
  seen (none is in use). Default output `$TMPDIR/vani-smoke`. Last line unchanged (`<passed>/<total> passed → …`).
- **`scripts/qa/phone_overflow.cjs`** (rewritten): 76 pages at 375 px, judged once drawn; "NOT DRAWN" fails (never
  "0"); past the screen's edge (not side-scrollers, fixed layers or a component's own clipping frame) and controls
  past their box fail; `phoneKnown` notes in `design_routes.cjs` (none left: all three faults it found were fixed).
- **`scripts/qa/budgets.mjs` + `budgets.json`** (U14, A9c-16, A9c-18): 19 routes cold at 1440 and 375 px — gzip
  bytes (all, script, CSS, fonts, data), requests, layout shift at both widths, time to heading, longest task; fails
  when a route grows past its budget (today + 10 % / ≥ 5 KB; requests + max(5, 20 %); CLS + 0.05, ≥ 0.1; time ×3,
  ≥ 10 s); second try for slow pages; a route that does not settle keeps its earlier budget; the review's goals per
  kind of page printed beside (targets, not enforced); `--write` re-measures. design-css made it rule **R13 speed**
  in `docs/DESIGN_RULES.md`.
- **`scripts/qa/design_rules.mjs` + baseline** (A9d-27): rules a–i per file, may only go down.
- **`scripts/qa/doclint.py`** (A10d-27): paths, `npm run` names, address/flow counts the repository contradicts;
  0 reports today. Last calibration (07:52): a `data/stage<N>` path other than `data/stage4` is the source
  repository's (HANDOFF.md §19 names `data/stage8/review_decisions.csv`); a wrong `data/stage4/…` path is still
  reported.
- **`scripts/qa/a11y.mjs` + `a11y.baseline.json`** (A9b-30): axe-core in three themes, a Tab walk, the palette's focus
  trap; counts per page, theme and rule may only go down (177 counts: label-content-name-mismatch 537 nodes,
  target-size 180, link-in-text-block 17, color-contrast 5); `--update` refuses when a page was not drawn and keeps
  entries the run did not measure.
- **`tsconfig.strict.json` + `scripts/qa/tsc_strict.mjs` + baseline** (A11-14): the stricter flags as a per-file
  ratchet (baseline 1,750 at 06:36).
- `liveprobe.cjs`: default output `$TMPDIR/vani-liveprobe`. `package.json`: scripts `test:smoke`, `test:phone`,
  `test:budgets`, `test:a11y`, `test:design`, `test:docs`, `typecheck:strict`; `vite-plugin-pwa` removed and
  `world-atlas` moved to dependencies (shared-build's request A9c-17; lockfile updated with `--package-lock-only`, no
  version changed, node_modules untouched). **No new dependency.**
- Foreign edit: `src/components/NotFound.tsx` (one attribute, `data-page="not-found"`; design-ui's later rewrite
  kept it).

## Verified
- Fresh build of the working tree (06:34): smoke desktop dark **127/129** — the two failures were real (/open-data and
  /about asked for index files not generated yet) and pass on the build of 06:51 (9/9 re-check); phone light + sepia
  **36/36**; a data folder without people.json → "FAIL list … sample missing" and the uncovered /people/:slug.
- Present tree (07:51): `smoke.mjs --list` → 129 addresses, 90 of 90 route patterns opened; doclint 0 reports.
- Phone check: 76 pages drawn; found and reported to owners: 'Find in this talk' past the talk bar, the daily-goal
  "+", the search page 159 px past its section — all three fixed by their owners (search 07:33, request answered).
- Budgets `--write` on the build of 06:51: 19/19 settled; the check passes 19/19 and fails on a budget set below
  today's figure. a11y check passes on the baseline and fails on a lowered count.
- `--locked` without a URL stops with exit 2; its session matches `e2e_lock.cjs` and `flows.mjs --signin` (code read).

## Requests
- Written: `release-ops--qa-smoke--A9c-16.md` (answered: release.sh runs design, strict, doclint, phone, budgets,
  a11y by name via EXTRA_CHECKS — doclint on by default and never stops, the others when switched on),
  `lock-server--qa-smoke--A15-06.md` (passed on to gate-client, who added the stage "smoke behind the lock" to
  `scripts/release/locktest.sh`, lines 134-143; its first run is gate-client's, pending at 07:52),
  `qa-flows--qa-smoke--A6a-16.md` (answered: flow 15.5-markers; 9.2/9.4/11.8 in audit-provenance),
  `search--qa-smoke--A11-15.md` (answered: fixed), `design-css--qa-smoke--A9c-18.md` (done: R13 in DESIGN_RULES.md).
- Answered: `qa-smoke--release-ops--A10d-10.md` (done), `qa-smoke--shared-build--A9c-17.md` (done).

## For the coordinator
1. After the audit build, on a quiet machine: regenerate the baselines (`node scripts/qa/design_rules.mjs --update`,
   `node scripts/qa/tsc_strict.mjs --update`, `node scripts/qa/a11y.mjs --base … --update`,
   `node scripts/qa/budgets.mjs --base … --write`), then switch the stages on
   (`EXTRA_CHECKS="doclint design strict phone budgets a11y"`). Right now design_rules is over its baseline in 5 places
   of builders' work in progress (explore/FlowsPage, home/FrontDoor, kg/atlas/ReviewPage, lectures/Transcript,
   timeplace/MiniMap — hand-made small caps, text under 12 px) and tsc_strict counts 1,802 against 1,750.
2. A11-14: switch `noUnusedLocals` on in `tsconfig.json` after the audit build (unused names in files being edited now).
3. A9b-30: axe-core is not a dependency; `a11y.mjs` takes `AXE_PATH` or `node_modules/axe-core`. Decide whether to add
   it as a devDependency (one package, no runtime effect) — until then the a11y stage runs the keyboard part only.
4. A15-06: read the result of gate-client's first locktest run with the new stage (`WORK_DIR/logs/smoke-locked.log`);
   when it passes, A15-06 is fixed.

## Partly-done pass (third account, from 2026-12-07 05:45 UTC)

| ID | was | now | what |
|---|---|---|---|
| A11-14 | partly | **fixed** | `noUnusedLocals: true` in `tsconfig.json` (the release type check). Three unused names were left in `src/` and are removed: import `nf` (`provenance/WhatsNew.tsx`), type import `UnitInfo` (`sem/SemPage.tsx`), helper `cap` (`timeplace/TodayPage.tsx`). Checked: tsc with the flag through a scratch tsconfig extending ours — 3 × TS6133 before, 0 after; `npx tsc --noEmit -p .` exit 0 with the flag in place. |
| A9b-30 | partly | **fixed** | `axe-core` 4.14.1 added as an exact devDependency (coordinator's decision: yes, dev only) — `package.json` + `package-lock.json`, one package. It never reaches the Lovable app: `lovable/apply_overlay.mjs` takes no devDependency except runtime ones and `@types/*`. `a11y.mjs` now runs its axe part from `node_modules` (head comment updated). Checked: `a11y.mjs --only home,verse --themes dark` on a scratch build — "axe from node_modules/axe-core/axe.min.js", no violations, palette keeps focus, nothing above the baseline. |
| A15-06 | partly | **fixed** | The pending stage has run in two real releases: "smoke behind the lock: 132/132 passed" (release records of 6 Dec 15:37 and 7 Dec 04:28 UTC, `checks.browser_lock`; `logs/smoke-locked.log` "through the lock (mock login …)"). |

Also (for A11-24, qa-flows): `smoke.mjs` got `--motion` (animations on; reducedMotion "no-preference") and
`--browser chromium|firefox|webkit` (a plain stop when the engine is not installed); `report.json` records both.
`smoke.mjs --motion`: 132/132 on the scratch build. Request `release-ops--qa-flows--A11-24.md` (a release stage with
`--motion`).

Files of other packages touched (single-line removals, Edit-sized): `src/features/provenance/WhatsNew.tsx`,
`src/features/sem/SemPage.tsx`, `src/features/timeplace/TodayPage.tsx`.

**For the coordinator:** `package.json` / `package-lock.json` now carry `axe-core` 4.14.1 (devDependencies) — other
checkouts run `npm install` (or `npm ci`) once. `noUnusedLocals` is on: an unused import in a builder's half-written
file now fails `tsc --noEmit -p .` (the release check). Baselines due on a quiet machine: `a11y.mjs --update` (axe
counts fell, e.g. home and verse label-content-name-mismatch 3 → 0 and 4 → 0), `tsc_strict.mjs --update` (TS6133
counts fell), `design_rules.mjs --update`, `budgets.mjs --write`. None regenerated here.
