# Hand-back — package `qa-flows`

Owner of: `scripts/qa/flows.mjs`, `scripts/qa/flows/**` (the existing files, and the new `shell.mjs`; the
`audit-<package>.mjs` files belong to their packages and were not edited here — their loading is unchanged).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/qa-flows`. Ports 5368 / 5369.

## Result (6 Dec 2026, 07:58 UTC — work finished)

13 findings: **fixed 11** (A11-01, A11-05, A11-09, A11-10, A11-12, A11-20, A2b-26, A3b-19, A4b-19, A5a-32, A5b-30),
**partly 2** (A11-11 — flows now cover 76 of the 108 tracker rows, 48 before; what is left is listed below; A11-24 —
slow phone, animations, other engines and an accessibility pass: runner options, a Chromium accessibility check and a
6× slowed-processor run done; installing Firefox/WebKit and adding axe-core are the coordinator's or owner's call).
Every mark is in `docs/audit/fix/status/qa-flows.jsonl`.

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
5. Rows still without a behaviour flow (A11-11; 32 of 108): 9.5 (embeds: ⏸ owner decision), 10.4/10.5 (link
   previews, pre-rendered pages: build output), 12.1–12.12 (hosting), 13.6, 15.1 (mirror), 15.7 (documentation),
   16.1/16.3–16.6 (the lock suites), 17.1–17.9 (the test process). The tracker should say plainly which rows have no
   flow (docs-records). Next for this package: the cross-device round trip behind the lock (lock-server's request,
   plan in the file) and carry-over on sign-in (8.3) on the locked test build.
6. Open with search: `requests/search--qa-flows--A11-10.md` — the same search address gives about 1.8× the results
   right after typing than after a reload (176 vs 97 letters of 1970 for “devotional service”); 6.1-search reports it
   as FLAKY/FAIL until fixed.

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
- `requests/search--qa-flows--A11-10.md` — the same search address gives 176 then 97 (871 then 492) results:
  first search of a cold tab vs after a reload. Open.
Received (answered in each file):
- `requests/qa-flows--timeplace-places--A3b-14.md` — kept (3.4-place waits for `/places/<slug>` after Back).
- `requests/qa-flows--qa-smoke--A6a-16.md` — 15.5-markers added; 9.2/9.4/11.8 already in `audit-provenance.mjs`.
- `requests/qa-flows--release-ops--A11-06.md` — touch versions of 1.5-share, 7.2-heat, 8.5-highlight done.
- `requests/qa-flows--gate-client--A11-12.md` — gate-client's answer (stage added, 11/11): nothing to do.
- `requests/qa-flows--coordinator--timeplace-flows.md` — timeplace-days' selector changes in 3.1-timeline and
  3.6-today kept (no conflict with this package's changes).
- `requests/qa-flows--me-data--A7b-17.md` — 8.1-time compares the letter's seconds from the same moment as the
  day's (taken; passes at both sizes).
- `requests/qa-flows--lock-server--A15-07.md` — the cross-device round trip behind the lock: **deferred** (it can be
  checked only behind the lock; plan written in the file: `8.4-roundtrip`, skipped unless signed in, then one word in
  locktest.sh's list).

## Verification
All on snapshot builds of the present tree served by `scripts/qa/serve.mjs` (dist2 06:39, dist3 07:00, dist4 07:31),
machine at load 75–100 on 4 processors (waits ×4). Logs and report.json of each run in the scratch folder.
- Desktop: rV (26 changed flows, 06:4x: all pass after fixes), rW (13 flows, 07:0x), rX (18 flows incl. the audit
  flows that had failed on waits in the morning — 4.3-network-address/list, 5.1-english-word, audit-sem-rail,
  audit-globe-*: all pass now; audit-map-keyboard FLAKY), rY/rZ (8.1, 8.2, 8.4, 8.5, 6.1, 7.2 on dist4: pass), rD3
  (2.6-together, 15.3, 15.5-marker, 15.5-markers, 13.2, 14.4: pass).
- Phone size (touch, `--mobile`, as every release now runs): rP (17 flows: 1.5-share, 7.2-heat, 8.5-highlight by
  touch, and the new flows), rP2 (2.4, 2.5, 7.5, 8.1, 8.2, 8.5, 15.5-markers), rP3 (6.1-search, 2.6-together): all
  pass after the fixes listed above.
- Processor slowed 6× (`--cpu 6`, A11-24): 1.3-command, 1.7-keys, 5.3-forgiving, 6.1-search, 6.4-meaning,
  13.5-palette-song — 6/6 pass, no letter lost (6.1 FLAKY on the search count difference below) (rC).
- timeplace-days' changes to 3.1-timeline and 3.6-today, with 4.2-qa: pass at desktop and phone size (rT, rTm).
- Behind the lock: gate-client's lock run (07:02): 11/11 flows passed as the approved reader.
- Mutation check (A11-10): a scratch build with five one-line faults — each strengthened flow failed on its fault
  (2.3 drawer named “Bg. 7.2” for another verse; 4.2 14,538 vs 14,539; 1.5 card without the translation; 15.3 a
  figure off; 6.2 the same verse three times) and passed on the real build.
- `node --check` on every flow file; `node scripts/qa/flows.mjs --list` loads all 263 flows (no `load-<name>`).
- Failures found on the way and where they went: 6.1-search once counted 176 letters of 1970 before a reload and 97
  after (the same address) → `requests/search--qa-flows--A11-10.md`; the catalogue chips → kg-generator (built).
- Changed by app changes since the morning and fixed in the flows: inks renamed (8.5), the hub's book-chapter figure
  (7.5, manifest prose.chapters), the book address `/read/` (2.5), the results panel `#search-results` (6.1, 5.x), the
  phone's filter sheet and year grid (6.1), the tracker's 3-minute window on a text (8.1, read from Tracker.tsx; the
  clock paused so the test's own seconds are not counted).

## Notes
- The repository build was blocked by Vite's lock (another builder's build); the checks used snapshot builds of the
  present tree in the scratch folder (`dist2` 06:39, `dist3` 07:00, `dist4` 07:31) served by `scripts/qa/serve.mjs`.
- 06:3x: the tree was briefly not buildable (SearchPage.tsx imported `firstOfKind` before pagefind.ts exported it —
  the search builder mid-change); fixed by 06:57.
- Edits by other packages to files of this package were kept: explore's `?view=flows` in 2.5-flows (07:09, a phone
  opens the matrix), timeplace-days' selectors in 3.1-timeline and 3.6-today, timeplace-places' line in 3.4-place.
- The flows use the present app: the release builds the tree it releases, so flows changed here follow pages that
  other builders changed this morning (listed under Verification).

## Second run (6 Dec, 08:17– UTC; the session ended about 08:25, continued in the next section)

Task: flows for the tracker rows without one (A11-11), why `8.1-time` is flaky, and — first, at the coordinator's
request — `14.5-catalogues`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/qa-flows2` (a copy of the runner
there loads flow files from `tree/scripts/qa/flows/`: symlinks to the tree's files, real copies only of the files being
changed; a flow goes into the tree only after it passes at desktop and phone size twice). Ports 5355 / 5356.

- **08:28 — `14.5-catalogues` fixed** (gate-client's report: release 15 would stop at it). The stories domain
  “History / Sacred History” now comes in two files (`history-sacred-history.json` + `-2.json`, 3,395 each); the page
  joins them (`mergeParts`, 6,790), the flow counted only the first. New `domainFiles()` in `knowledge.mjs` finds every
  part as `mergeParts` does and the count covers all of them. Build of the tree of 08:27: old version fails (“expected
  3,395 … got 6,790”), new one passes at desktop and phone size, twice each. Answer in
  `requests/qa-flows--gate-client--A11-12.md`.

## Second run, continued (6 Dec, 08:47–09:17 UTC, another session) — work finished

New scratch: `/tmp/claude-0/s/494554464780/scratchpad/b/qa-flows/` (`tree/`: a copy of the runner that loads the
flow files through symlinks to the tree, real copies only of files being changed). Ports 5516 / 5517. Build of the
tree of 08:47 (`dist/`).

- **08:52 — why `8.1-time` was flaky: found and fixed** (`scripts/qa/flows/me.mjs`). Two causes, both in the test:
  1. The flow paused the page's clock with `page.clock.pauseAt(<page's Date.now() + 500>)`. Playwright refuses a
     moment already behind the page's clock ("clock.pauseAt: Error: Cannot fast-forward to the past"), and on a busy
     machine more than 0.5 s can pass between reading the clock and pausing it. Reproduced: with 0.8 s between the two
     the old flow fails with exactly that error. New `pauseClock()`: if Playwright says "to the past", the clock is
     already stopped by then, so a second reading from the stopped clock cannot miss. With 0.8 s and 1.5 s of delay
     injected: passes.
  2. The page's clock started at the real time, and the test lets about 5 minutes pass on it: a run in the last
     minutes before midnight UTC files the seconds under two days, and both 8.1-time ("the Letters section of today")
     and 8.2-dashboard ("2 minutes today") fail — reproduced with the clock set to 23:58:30. The clock now starts at
     noon UTC of today (`openWithClock`), and the day is read from the page.
  The earlier cause (the letter's seconds counted before the pause, me-data's note) was fixed in the first run.
  Checked: 8.1-time, 8.2-dashboard, 8.4-bookmark, 8.5-highlight at desktop and phone size, twice each: 4/4 every time.
- **6.1-search (A11-10): the page was at fault, and search fixed it** (answer in
  `requests/search--qa-flows--A11-10.md`, 08:16: Pagefind extends a word's stem only over the index chunks already
  loaded; typing loaded more of them than a reload). The flow is right as it is (it compares the count before and
  after the reload). Check on the build of 08:47 below.
  Checked on the build of 08:47: a fresh tab at `/search?q=devotional+service&kind=Letter` 871 and `…&year=1970` 176
  (the counts the typed tab gave; before search's fix 492 and 97), the typed tab 6,709 in all kinds; `6.1-search`
  with `--retries 0` passes at desktop, phone, desktop `--cpu 6` (twice) and phone `--cpu 6`.
- **09:07–09:16 — axe-core (A11-24): new flow `10.3-axe` in `scripts/qa/flows/shell.mjs` (in the tree since 09:16).** For the coordinator to add, dev
  only: **`axe-core` version `4.14.1`** (npm, MPL-2.0; `npm install --save-dev --save-exact axe-core@4.14.1`, i.e.
  `"axe-core": "4.14.1"` in `devDependencies`). The same package `scripts/qa/a11y.mjs` (qa-smoke) already looks for
  (`node_modules/axe-core/axe.min.js`), so one dependency serves both; `@axe-core/playwright` is not needed (both
  scripts inject `axe.min.js` themselves). The flow runs axe on what only a flow reaches — the open command palette, the
  side panel, the open knowledge panel, a note, the search filters (a sheet on a phone) — in the three themes, failing
  on serious and critical faults; it is skipped (not failed) until axe-core is installed (or `AXE_PATH` names the file).
  Found on the way, written as requests and listed in the flow as known (they do not fail it; an entry no longer seen
  is named in its warnings): `requests/palette--qa-flows--A11-24.md` (a live region inside the palette's listbox —
  critical; faint text on the chosen row, 4.36:1 in dark; Close shows “Esc” but is named “Close”) and
  `requests/search--qa-flows--A11-24.md` (the count on the chosen kind tab, 4.36:1 in dark; also in a11y.mjs's baseline).
- **09:16 — new flow `16.6-quiet`** (`scripts/qa/flows/shell.mjs`, rows 16.6, 10.4, 10.5): what a visitor who is
  not let in can read says nothing about what is inside (owner's decision of 6 Dec; CLAUDE.md rule 3) — the HTML the
  server sends for `/`, a verse, a letter, `/knowledge` and a search before the app runs (title, `noindex`,
  description and Open Graph / Twitter tags, no preview picture, no text in the body), the install manifest (name and
  description, no shortcuts or screenshots) and robots.txt (`Disallow: /`). Mutation check on a copy of the build: it
  fails on each of five faults put into index.html (a description with figures, an `og:image`, `index, follow`, a
  verse reference in the body, a title naming the letters) and passes on the real one.
- **Verification of this run** (build of the tree of 08:47 in the scratch folder, port 5516, load 7–65 on 4
  processors, `--retries 0`): `me.mjs` (8.1-time, 8.2-dashboard, 8.4-bookmark, 8.5-highlight) 4/4 at desktop and
  phone size, twice each (r6); `shell.mjs` (10.3-axe with `AXE_PATH` = axe-core 4.14.1 unpacked in the scratch folder,
  10.3-names, 10.3-shell, 16.6-quiet) all pass at desktop and phone size, twice each (r16; 10.3-shell is desktop
  only); 10.3-axe without axe-core: skipped with a plain message (r17); `node scripts/qa/flows.mjs --list` loads 298
  flows, no `load-…` flow; `node --check` on both files.
- **Rows (A11-11):** the flows now name 80 of the 108 tracker rows (my count; shared-build's new
  `9.5-embed-tab-date` covers 9.5). The 28 left are not reader actions in the app (hosting 12.x, 13.6 not built, the
  mirror 15.1, documentation 15.7, the lock 16.1/16.3–16.5, the test process 17.x): listed with where each is checked
  in `requests/docs-records--qa-flows--A11-11.md`, asking the tracker to say so plainly. Marked `partly`.
- **Marks:** A11-11 partly (the tracker's sentence, docs-records), A11-24 partly (the coordinator adds
  `axe-core@4.14.1`; Firefox/WebKit only on another machine). The other 11 of this package stay fixed.

### What the coordinator must do (this run)
1. Add the dev dependency **`axe-core` `4.14.1`** (`npm install --save-dev --save-exact axe-core@4.14.1`). Then
   `10.3-axe` runs in every release instead of being skipped, and `scripts/qa/a11y.mjs` gets its axe part too.
2. Release note: `8.1-time` is no longer flaky (two causes in the test, both fixed); `6.1-search`'s count difference
   was the page's (fixed by search at 08:16) — the flow now passes at both sizes and with a slowed processor.
3. Requests written: `palette--qa-flows--A11-24.md`, `search--qa-flows--A11-24.md`,
   `docs-records--qa-flows--A11-11.md`. When palette fixes its three faults, `10.3-axe` warns "known axe fault no longer
   seen" — take the entries out of `AXE_KNOWN` in `scripts/qa/flows/shell.mjs`.

### Not checked
- 10.3-axe and 16.6-quiet on the locked build (`--signin approved`, locktest's stage): not run here (the lock suites
  are the coordinator's at release). 16.6-quiet reads only static files, which the locked build serves the same way.
- Firefox / WebKit: not installed on this machine (coordinator: must not be changed here).
- The flows at a load of 80–100 (the release machine's usual load): this run saw up to 65.

## Partly-done pass (third account, from 2026-12-07 05:45 UTC)

| ID | was | now | what |
|---|---|---|---|
| A11-24 | partly | **deferred** | axe-core 4.14.1 is now a dev dependency (added in this pass, see qa-smoke's hand-back), so `10.3-axe` runs instead of being skipped: passes at desktop and phone size twice each, `axeKnown` empty (the palette's and search's faults are mended). `smoke.mjs` got `--motion` and `--browser`; smoke with animations on: 132/132. Left (plan): Firefox and WebKit cannot be installed for Playwright on this machine — on another machine `npx playwright install firefox webkit`, then `smoke.mjs --browser webkit|firefox` and `flows.mjs --browser webkit|firefox`; a release stage with `--motion` asked of release-ops (`requests/release-ops--qa-flows--A11-24.md`). |
| A11-11 | partly | partly | New flow **`15.1-mirror`** (`scripts/qa/flows/coverage.mjs`, rows 15.1 and 15.6): "View raw JSON" of a verse, a talk, a letter and a book chapter fetches the mirrored stage 4 file byte for byte, with the SHA-256 that `data/stage4.SHA256SUMS.txt` records. Passes at desktop and phone size twice each (4 files compared per run). Flows now name **81 of 108** rows. The 27 left are not reader actions in the app (12.1–12.12, 13.6, 15.7, 16.1/16.3/16.4 — used by `e2e_lock.cjs` behind the lock —, 16.5, 17.1–17.9). Left: the tracker's plain sentence that these rows have no flow — docs-records' file; `requests/docs-records--qa-flows--A11-11.md` updated with today's list. |

Not checked: `15.1-mirror` behind the lock (it is not in locktest's list; the locked build serves `/corpus/stage4/` through
the data proxy, which may answer differently) and against a fault put in (the comparison is a plain byte and hash check).
