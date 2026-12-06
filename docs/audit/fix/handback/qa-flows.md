# Hand-back — package `qa-flows`

Owner of: `scripts/qa/flows.mjs`, `scripts/qa/flows/**` (the existing files, and the new `shell.mjs`; the
`audit-<package>.mjs` files belong to their packages and were not edited here — their loading is unchanged).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/qa-flows`. Ports 5368 / 5369.

## Result (6 Dec 2026, 07:3x UTC)

13 findings: **fixed 11** (A11-01, A11-05, A11-09, A11-10, A11-12, A11-20, A2b-26, A3b-19, A4b-19, A5a-32, A5b-30),
**partly 2** (A11-11 — 60 rows had no flow, most now have one, see below; A11-24 — slow phone, animations, other
engines and an accessibility pass: runner options and a Chromium accessibility check done, the engines and axe-core
are the coordinator's or owner's call). Every mark is in `docs/audit/fix/status/qa-flows.jsonl`.

## What the coordinator must do
1. Nothing to release by hand: every release runs `scripts/qa/flows.mjs` (desktop and, since release-ops' change,
   phone). The suite is stricter now — a console error or a 4xx/5xx answer fails a flow; `FLOWS_CONSOLE=note` in the
   environment turns them back into notes for a release that must go out (say so in the release notes).
2. Waits stretch by themselves with the load (×1–4, header `waits ×N`); `--slow N` sets it, `--slow 1` keeps the
   limits as written. A flow that fails and then passes is FLAKY and named in the RESULT line (it stops a release only
   with `FLOWS_FAIL_ON_FLAKY=1`, release-ops' decision).
3. `14.5-catalogues` warns (does not fail) while the catalogue chips count entries the list leaves out; kg-generator
   built the fix (07:01) — the warning disappears when `public/kg` is regenerated.
4. Decide for A11-24: install Firefox and WebKit for Playwright on the release machine
   (`npx playwright install firefox webkit`, then `--browser firefox|webkit` works), and whether `@axe-core/playwright`
   may be added (a new dependency; meanwhile `10.3-names` checks accessible names through Chromium's own tree).
5. Rows still without a behaviour flow (A11-11): 8.3 (carry-over on sign-in: needs the locked build with a reader
   who saved before signing in), 10.1 (offline: the runner blocks service workers), 9.5 (embeds: ⏸ owner decision),
   12.x, 13.1/13.4/13.6, 15.1/15.2/15.6/15.7, 16.x (the lock suites cover the lock), 17.x (the process rows).

## What changed in the runner (`scripts/qa/flows.mjs`)
- Verdict over all attempts (A11-01): FLAKY line, count, ids on the last line (release.sh quotes it), first error of
  every earlier attempt in report.json / summary.txt; `--fail-on-flaky`.
- Console errors and 4xx/5xx responses fail a flow (A11-09), unless the flow declares them (`allowConsole`,
  `allowFailed`, `t.allow(re)`); requests the flow answers itself (page.route fulfil/abort) are not counted, nor a 404
  for a knowledge file of one item (`/kg/unit/…`: the app asks knowing it may not exist). `FLOWS_CONSOLE=note`.
- Waits stretch with the machine's load (`pace` in lib.mjs: 1 idle … 4 busy, or `--slow N`): Playwright's default
  limits, every `{ timeout }` a flow gives a Playwright wait, `until()` / `settledTally()` / `heading()`, and the
  per-flow limit. The header says `waits ×N`; report.json `waits`. Time limits that are expectations were loosened
  instead (A11-05: 6.1 first results 30 s, 6.4 ranking 2,500 ms; measured values are metrics, the slowest three in
  summary.txt).
- `flow.timeout` (seconds) for flows that walk many pages; `flow.chromium` for flows that need the DevTools protocol.
- New options: `--signin approved|admin --mock URL` (a locked build: session planted as e2e_lock.cjs does; refuses an
  open build), `--cpu N` (slow processor), `--motion` (animations on), `--browser chromium|firefox|webkit`, `--slow N`.
- Section files are loaded one by one; a file that does not load is a failing flow `load-<name>`.

## Flows changed or added (files of this package)
- reading.mjs: 1.5-share checks the card text = the verse's translation and ink in the middle of the PNG, and now runs
  **by touch on a phone** (tap, menu closed by its button, the “¶ n” paragraph link); 1.7-keys reads the “Reading size
  N%” message through a MutationObserver.
- me.mjs: 8.5-highlight takes the first ink whatever its name (inks renamed Yellow/Green/Blue/Magenta) and now runs
  **by touch on a phone** (selection as a long press leaves it, the ink tapped).
- explore.mjs: 7.2-heat **by touch on a phone** (first tap names the verse under the grid, Next, Open the verse); new
  7.3-trends, 7.5-hub (book chapters = manifest `prose.chapters`, as the hub shows them), 2.5-flows (book address
  `/read/<BOOK>?g=…`; the explore package added `?view=flows` because a phone opens the matrix), **2.4-constellation**
  (an item of the list re-centres address, panel and trail; Back to the previous centre returns).
- coverage.mjs: 15.3 reads each figure from its labelled tile; 15.5 waits for the file page's heading; **15.5-markers**
  (the marker under a talk, a letter, a book chapter and a song: its words and its file page — asked by qa-smoke).
- discover.mjs: 6.1 limits 30 s, results list `#search-results`, the “all kinds” total taken once the kind tabs add
  up, the year's list waited for (the count changes a moment before the list), the year tapped in the phone's filter
  sheet; 6.4 ranking under 2,500 ms; 6.2 verse of the day by the home page's rule (citecounts.json, cycleIndex).
- language.mjs: results selector `#search-results`.
- timeplace.mjs: 4.2-qa compares with qa/index.json and waits for the full all-years figure; 3.6-today counts
  recordings; 3.2-lens first tap must select; new 3.5-day-edges (an impossible date; the day after 14 Nov 1977).
- knowledge.mjs: new 14.8-panel, 14.9-notice (20 addresses), 14.3-galaxy, 14.7-review, 14.11-themes,
  14.5-catalogues; 14.5-catalogue follows the new wording.
- connections.mjs: 2.3 drawer named after the verse clicked, its translation shown, the address unchanged.
- shell.mjs (new): 10.3-names (every control and picture on 14 screens has an accessible name — Chromium's
  accessibility tree, no new dependency), 10.3-shell (skip link first, focus into the page; one main, one h1, lang,
  title).
- Warnings turned into expectations or skips (A11-09): knowledge, lists 11.7, me 8.5, songs 13.2, explore 7.4,
  connections 2.3.

## Requests
Written by qa-flows:
- `requests/release-ops--qa-flows--A11-20.md` — **done** by release-ops (06:40): flaky does not stop a release by
  default (`FLOWS_FAIL_ON_FLAKY=1`), RELEASING.md §4/§6 rewritten, phone flows run by default (`FLOWS_MOBILE=0`).
- `requests/gate-client--qa-flows--A11-12.md` — **done** by gate-client: locktest.sh stage “flows behind the lock”;
  their run at 07:02: 11/11 flows passed as the approved reader on the locked build.
- `requests/kg-generator--qa-flows--A5b-30.md` — **built** by kg-generator (07:01); reaches `public/kg` with the
  next generator run.
Received (answered in each file):
- `requests/qa-flows--timeplace-places--A3b-14.md` — kept (3.4-place waits for `/places/<slug>` after Back).
- `requests/qa-flows--qa-smoke--A6a-16.md` — 15.5-markers added; 9.2/9.4/11.8 already in `audit-provenance.mjs`.
- `requests/qa-flows--release-ops--A11-06.md` — touch versions of 1.5-share, 7.2-heat, 8.5-highlight done.

## Verification
RESULTS_PLACEHOLDER

## Notes
- The repository build was blocked by Vite's lock (another builder's build); the checks used snapshot builds of the
  present tree in the scratch folder (`dist2` 06:39, `dist3` 07:00) served by `scripts/qa/serve.mjs`.
- 06:3x: the tree was briefly not buildable (SearchPage.tsx imported `firstOfKind` before pagefind.ts exported it —
  the search builder mid-change); fixed by 06:57.
- Two edits by other packages to files of this package were kept: explore's `?view=flows` in 2.5-flows (07:09) and a
  change in me.mjs (07:15).
