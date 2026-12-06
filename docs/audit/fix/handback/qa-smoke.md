# qa-smoke — hand-back

Package: page test (`scripts/qa/smoke.mjs`), probes (`serve.mjs`, `shots.cjs`, `phone_overflow.cjs`,
`design_routes.cjs`, `chunkgraph.py`, `liveprobe.cjs`), `tsconfig*.json`, `package.json`; roadmap U14.
Scratch: /tmp/claude-0/s/770239987828/scratchpad/w5/qa-smoke · ports 5366 (QA server, mine), 5367.

## State (07:15 UTC)
16 findings: fixed 9 (A10a-01, A11-03, A11-04, A10a-03, A11-15, A11-21, A10d-27, A15-08, A9d-27), partly 3 (A11-14,
A6a-16, A15-06), deferred 1 (A12-16 → package fidelity); A9c-16, A9c-18 and U14 (budgets) and A9b-30 (accessibility)
are being checked now — see the last section.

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
  approved reader), `--shots`; per address `known: { match, why }` excuses exactly one reason of another package's
  open finding and says when it is no longer seen. Default output `$TMPDIR/vani-smoke`. Last line unchanged.
- **`scripts/qa/phone_overflow.cjs`** (rewritten): 76 pages at 375 px, judged once drawn; "NOT DRAWN" fails (never
  "0"); past the screen's edge (not side-scrollers, fixed layers or a component's own clipping frame) and controls
  past their box fail; `phoneKnown` notes in `design_routes.cjs`.
- **`scripts/qa/budgets.mjs` + `budgets.json`** (U14): 19 routes cold at 1440 and 375 px — gzip bytes (all, script,
  CSS, fonts, data), requests, layout shift at both widths, time to heading, longest task; fails when a route grows
  past its budget (today + 10 % / ≥ 5 KB; requests + max(5, 20 %); CLS + 0.05, ≥ 0.1; time ×3, ≥ 10 s); second try for
  slow pages; the review's goals printed beside (not enforced); `--write` re-measures.
- **`scripts/qa/design_rules.mjs` + baseline** (A9d-27): rules a–i per file, may only go down.
- **`scripts/qa/doclint.py`** (A10d-27): paths, `npm run` names, address/flow counts the repository contradicts.
- **`scripts/qa/a11y.mjs` + baseline** (A9b-30): axe-core in three themes + Tab walk + palette focus trap.
- **`tsconfig.strict.json` + `scripts/qa/tsc_strict.mjs` + baseline** (A11-14): the stricter flags as a per-file ratchet.
- `liveprobe.cjs`: default output `$TMPDIR/vani-liveprobe`. `package.json`: scripts `test:smoke`, `test:phone`,
  `test:budgets`, `test:a11y`, `test:design`, `test:docs`, `typecheck:strict`; `vite-plugin-pwa` removed and
  `world-atlas` moved to dependencies (shared-build's request; lockfile updated with `--package-lock-only`, no version
  changed, node_modules untouched). No new dependency.
- Foreign edit: `src/components/NotFound.tsx` (one attribute, `data-page="not-found"`).

## Verified
- Fresh build of the working tree (06:34): smoke desktop dark **127/129** — the two failures were real (/open-data and
  /about asked for index files not generated yet) and pass on the build of 06:51 (9/9 re-check); phone light + sepia
  **36/36**; a data folder without people.json → "FAIL list … sample missing" and the uncovered /people/:slug.
- Phone check: 76 pages drawn; found and reported to owners: 'Find in this talk' past the talk bar and the daily-goal
  "+" (both fixed since), the search page 159 px past its section (open: request to search, listed as known).
- Budgets `--write` on the build of 06:51: 19/19 settled (table in the release request and below).

## Requests
- Written: `release-ops--qa-smoke--A9c-16.md` (answered: release.sh runs design, strict, doclint, phone, budgets,
  a11y by name via EXTRA_CHECKS — doclint on by default, the others when the coordinator switches them on),
  `lock-server--qa-smoke--A15-06.md` (forwarded by lock-server to gate-client, owner of locktest.sh),
  `qa-flows--qa-smoke--A6a-16.md`, `search--qa-smoke--A11-15.md`, `design-css--qa-smoke--A9c-18.md`.
- Answered: `qa-smoke--release-ops--A10d-10.md` (done), `qa-smoke--shared-build--A9c-17.md` (done).

## For the coordinator
1. After the audit build: regenerate the baselines (`node scripts/qa/design_rules.mjs --update`,
   `node scripts/qa/tsc_strict.mjs --update`, `node scripts/qa/a11y.mjs --base … --update`,
   `node scripts/qa/budgets.mjs --base … --write` on a quiet machine), then switch the stages on
   (`EXTRA_CHECKS="doclint design strict phone budgets a11y"`). Right now design_rules fails on 10 new hits of five
   builders' work in progress (explore/FlowsPage, home/FrontDoor, lectures/Transcript, search/SearchPage,
   timeplace/MiniMap — hand-made small caps, tiny text, a grid without base columns).
2. Switch `noUnusedLocals` on in `tsconfig.json` after the audit build (5 unused names + 2 implicit returns, all in
   files being edited now) — A11-14.
3. axe-core: not a dependency; `a11y.mjs` takes `AXE_PATH` or `node_modules/axe-core`. Decide whether to add it as a
   devDependency (one package, no runtime effect) — until then the release's a11y stage runs the keyboard part only.
