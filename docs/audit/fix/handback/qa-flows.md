# Hand-back — package `qa-flows` (running record, kept current while the work goes on)

Owner of: `scripts/qa/flows.mjs`, `scripts/qa/flows/**` (the existing files; the `audit-<package>.mjs` files belong
to their packages and are not edited here). Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/qa-flows`.
Ports 5368 / 5369.

## State at start (06:0x UTC, 6 Dec 2026)
- 13 findings open: A11-01, A11-05, A11-09, A11-10, A11-11, A11-12, A2b-26, A3b-19, A4b-19, A5a-32, A5b-30, A11-20,
  A11-24.
- Request to this package: `requests/qa-flows--timeplace-places--A3b-14.md` (one line of `timeplace.mjs` changed by
  timeplace-places). Kept: `3.4-place` still waits for `/places/<slug>(\?|$)` after Back.

## What changed in the runner (`scripts/qa/flows.mjs`)
- Verdict over all attempts (A11-01): FLAKY line, count, ids on the last line (release.sh quotes it), first error of
  every earlier attempt in report.json / summary.txt; `--fail-on-flaky`.
- Console errors and 4xx/5xx responses fail a flow (A11-09), unless the flow declares them (`allowConsole`,
  `allowFailed`, `t.allow(re)`); requests the flow answers itself (page.route fulfil/abort) are not counted, nor a 404
  for a knowledge file of one item (`/kg/unit/…`: the app asks knowing it may not exist). `FLOWS_CONSOLE=note` turns
  them back into notes (escape hatch for a release; the summary says so).
- Waits stretch with the machine's load (`pace` in lib.mjs: 1 idle … 4 busy, or `--slow N`): Playwright's default
  limits, every `{ timeout }` a flow gives a Playwright wait, `until()` / `settledTally()` / `heading()`, and the
  per-flow limit. Time limits that are expectations are not stretched (they were loosened, A11-05). The header says
  `waits ×N` when stretched; report.json `waits`.
- `flow.timeout` (seconds) for flows that walk many pages; `flow.chromium` for flows that need the DevTools protocol.
- New options (A11-12, A11-24): `--signin approved|admin --mock URL` (a locked build: session planted as
  e2e_lock.cjs does), `--cpu N` (slow processor), `--motion` (animations on), `--browser chromium|firefox|webkit`.
- Section files are loaded one by one; a file that does not load is a failing flow `load-<name>`. The loading of the
  `audit-*.mjs` files is unchanged.

## Flows changed or added (existing files of this package)
- connections.mjs (A11-10): the side panel must name the verse clicked (`data-verse`) and show the start of its
  translation from the stage-3 file; the page address (path + query) must not change — the `#p…` of a chapter may
  follow the scroll.
- timeplace.mjs (A11-10, A3b-19): 4.2-qa compares with qa/index.json (the year, and all years once every year file is
  read), searches “soul” (each card holds it), follows “Read in context” to the segment, Back keeps year and word;
  3.6-today counts recordings (second files folded) and parses the new bar labels; 3.2-lens first tap must select;
  new 3.5-day-edges (/day/1970-02-30 “is not a date”; /day/1977-11-15 after the disappearance on 14 Nov 1977).
- reading.mjs (A11-10): 1.5-share needs the paragraph-link button, the card text = the verse's translation, and ink in
  the middle of the PNG (decoded in the page); 1.7-keys reads the “Reading size N%” message through a
  MutationObserver (a poll missed the 1.6 s toast on a busy machine) and checks the percentage.
- coverage.mjs (A11-10): 15.3 reads each figure from its labelled tile on /pipeline and on a collection page; 15.5
  waits for the file page's own heading.
- discover.mjs (A11-05, A11-10): 6.1 limits 30 s (idle ≈ 1.5 s, measured values printed), the typed text checked;
  6.4 ranking under 2,500 ms (idle ≈ 20 ms); 6.2 three “Surprise me” must give at least two items, “A verse” once,
  and the verse of the day must be stats.json topCited[day % n] and change the next day.
- knowledge.mjs (A5a-32, A5b-30, A11-11): new 14.8-panel (panel on a verse, talk, letter, book chapter: notice on the
  closed bar, opens by keyboard, link to /knowledge/unit/…, the unit page's notice and “At a glance”, Back; a talk
  without a file shows no panel and no empty box), 14.9-notice (the notice on 20 knowledge addresses), 14.3-galaxy
  (“krsna” → the most-mentioned Kṛṣṇa, its page, Back, list view, Back), 14.7-review (the four tiles = kg manifest),
  14.11-themes (letters and Back; remove a concept, add “gurukula”, kept after reload), 14.5-catalogues (the other
  five catalogues: notice; a domain's list = its file by the page's rule); 14.5-catalogue's text check follows the
  new wording (“2,237 analogies of 3,520”).
- explore.mjs (A4b-19): new 7.3-trends (a year's talks and letters in the yearly table open lists with exactly those
  numbers; Back), 7.5-hub (hub numbers = index manifest; a pulse year opens the timeline on that year).
- shell.mjs (new, A11-11, A11-24): 10.3-names (every control and picture on 14 screens has an accessible name — the
  Chromium accessibility tree, no new dependency), 10.3-shell (skip link first, focus into the page; one main, one h1,
  lang, title).
- Warnings turned into expectations or skips (A11-09): knowledge (analogies count), lists 11.7, me 8.5, songs 13.2,
  explore 7.4, connections 2.3; the remaining `t.warn` are timing notes.

## Requests written
- `requests/release-ops--qa-flows--A11-20.md` — release.sh: stop on flaky unless RELEASE_ALLOW_FLAKY=1 (optional);
  RELEASING.md wording (console errors fail; FLOWS_CONSOLE=note; waits stretch; no fixed flow count).
- `requests/gate-client--qa-flows--A11-12.md` — locktest.sh: run ten core flows with `--signin approved`.
- `requests/kg-generator--qa-flows--A5b-30.md` — catalogue chips count entries the list leaves out (questions: 22
  of 34 domains; refuted 1, instructions 2, stories 1).

## In progress (06:55 UTC)
- Verification runs of the new and changed flows on a fresh build of the present tree; a scratch build with five
  one-line faults (A11-10) to see each strengthened flow fail.
