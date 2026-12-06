# Hand-back — package `provenance` (About, What's new, source browser, Data files; the sync guard)

Owner of: `src/features/provenance/**`, `scripts/changelog.py`. Worked 05:54–07:45 UTC, 6 Dec 2026. Scratch builds and
servers only (`/tmp/claude-0/s/770239987828/scratchpad/w5/provenance`, ports 5352 / 5353, both stopped at the end).
Nothing written to git.

## Result — 21 findings: 18 fixed, 1 deferred, 2 needs-owner (all in `docs/audit/fix/status/provenance.jsonl`)

| id | status | what |
|---|---|---|
| A10c-02 | fixed | every figure of the four pages drawn from the data through `<Fig>` (`data-fig` + `data-value`; dates, times, commits `data-fig-text`; names `data-id`); letters 6,582 to 1,807 people from 87 places, as the letters page counts them |
| A6a-02 | fixed | About: section "The knowledge layer" with `<KgNotice/>`; private library stated; rights card names the one addition |
| A6a-03 | fixed | What's new reads both change logs, one list, newest first; two "synced" tiles |
| A6a-04 | fixed | song files link to their reading page; songs folder described |
| A6a-19 | fixed | source browser refuses `..`, `.`, empty segments, `\`, `%`, `?`, `#`, `:` and unknown folders before any request |
| A6a-05 | fixed | mirror repository, folder, commit and date on every source page |
| A6a-07 | fixed | Data files names every family on disk (optional files only when the data says they exist — no 404) |
| A6a-13 | fixed | Tree / Raw text are real tabs (shared `Tabs` / `TabPanel`: arrows, Home/End, panels) |
| A6a-15 | fixed | a missing file offers only "Browse <folder>" |
| A6a-23 | fixed | 44 px targets on phones (What's new, folder rows, JSON tree, About); one class in `pipeline/embeds.tsx` |
| A6a-27 | fixed | "1 file" |
| A6a-30 | fixed | folder filter in `?q=`, scroll position kept per history entry |
| A6a-36 | fixed | long names take two lines on phones (break-all), full name as tooltip |
| A6a-38 | fixed | file actions in one row at 375 px (lesser actions as 44 px icons) |
| A9b-17 | fixed | every scrolling region on /open-data, /embed, /knowledge/review takes the focus (small foreign edits, below) |
| A6a-31 | fixed | What's new as the one record of both mirrors: labels, KgNotice, samples → knowledge-file page and the text, "New since your last visit" |
| A6a-34 | fixed | sync guard: `scripts/changelog.py` classifies each sync (`byFolder`, `unexpected`, `before`), `check` exits 3 on removed texts or rising watched counts until `sync-ack <commit>` is in HANDOFF.md; shown on What's new and (pipeline) on the coverage page; run by every release (release-ops) |
| A10c-26 | fixed | "Generated data" block: each layer judged by the mirror commits it was built from (its own record, else `build_state.json` `from`, written by build_all.py since 07:04 — index-a) against the syncs on record, per folder where a layer reads one; the build's `check` named |
| A6a-32 | deferred | done another way now: the open-data flow walks the disk and fails on a family without a card (every release runs the flows). Later: a generated `catalogue.json` (generators are other packages') |
| A10e-16 | needs-owner | reviewer's tool: shape agreed with the source team, who the reviewers are, decision 5; supabase/gate need both lock suites |
| A12-18 | needs-owner | where a "report a difference" goes (no e-mail address in code; a table needs supabase); the dated "checked against its file" line waits for the fidelity stage to write a date into the index |

## Files

Own: `src/features/provenance/{About,WhatsNew,SourceBrowser,OpenData,JsonTree,figures,syncGuard}.tsx`
(`figures.tsx`, `syncGuard.tsx` new), `scripts/changelog.py`, `scripts/qa/flows/audit-provenance.mjs` (new).
Small foreign edits (exact replacements, listed in the marks): `src/features/pipeline/embeds.tsx` (one class, A6a-23,
pipeline kept it), `scripts/mirror_tool.py` (one line `CL.annotate(...)`, A6a-34, sync kept it in its rewrite),
`src/features/embed/EmbedPage.tsx` (3 attributes) and `Configurator.tsx` (1) — shared-build's; and
`src/features/kg/atlas/ReviewPage.tsx` (1 line) — kg-atlas's; EmbedPage.tsx and ReviewPage.tsx were edited by their
owners afterwards (07:27) and still hold these lines.

## Requests

Sent, all answered and done: `sync--provenance--A6a-34`, `release-ops--provenance--A6a-34`, `pipeline--provenance--A6a-34`,
`index-a--provenance--A10c-26`. Received, all answered (each file has the answer): `provenance--index-a--years`,
`--index-b--A10c-13` (Talk transcripts tile + recordings), `--lock-server--A15-13` (Download original saves the bytes
already received and hashed — no second request), `--pipeline--A6a-14` (decimal sizes), `--reader-books--A10c-03`
(Prose-book files tile, chapters in books), `--sem--A9d-09` (measure), `--home-journeys-network--A9d-03`,
`--coordinator--opendata-dict` (dict/w card + new fields), `--pipeline--A8b-02` (e-mail masking kept).

## How to check (left runnable)

- `node scripts/qa/flows.mjs --base <server> --only audit-prov-about-figures,audit-prov-whatsnew-figures,audit-prov-source-figures,audit-prov-source-refuses,audit-prov-source-songs,audit-prov-source-tabs,audit-prov-open-data,audit-prov-scroll-keys`
  (add `--mobile` for the phone; `audit-prov-source-tabs` is desktop only). The figure flows compare every marked figure
  with the indexes on disk by a rule per key; a new figure needs its rule, and an unmarked number fails.
- `python3 scripts/changelog.py check` — exit 0 today ("nothing unexpected in either change log").
- Last run, on a scratch build of 07:38 UTC with every change above: the eight flows plus rows 9.1, 9.2, 9.4, 11.8 —
  15/15 pass on desktop, 13/13 on the phone (2 desktop-only skipped); whole-tree type check 0 errors (07:39).

## Second session — 08:47–08:52 UTC, 6 Dec 2026 (another account; scratch `/tmp/claude-0/s/494554464780/scratchpad/b/provenance`, port 5508, stopped)

Took over from the record above ("nothing in progress"; the package was still "running" in the register). Checked the
present tree after release 15's data: whole-tree type check 0 errors, `changelog.py check` exit 0, all nine requests
received still answered, no new request. The eight flows found two faults that release 15's data had brought out:

- `audit-prov-open-data` (A6a-07): four new families on disk had no card — `index/changes/` (the full record of each
  sync, written by the sync since 08:03 UTC; the change-log entry names it in `detail`), `index/privacy.json` (the
  sync's privacy report — file, key, kind, never a value), `kg/gone.json` and `kg/concepts/redirects.json`. Cards added
  in `OpenData.tsx`; the `changes/` card is shown only when a change-log entry names a detail file (its example is the
  newest one), so it never asks for a file that may answer 404. `detail?: string` added to `GuardedEntry`
  (`syncGuard.tsx`). The flow now also holds the `changes/` card to that rule.
- `audit-prov-whatsnew-figures`: the first entry with `byFolder` ({folder: {added, changed, removed}}) arrived; the
  flow's rule gave the whole folder record where the page (rightly) shows its count for one kind. Fixed in the flow only.

Checked on a scratch build of 08:50 UTC: the eight flows 8/8 desktop, 7/7 phone (1 desktop-only skipped); "Try it" on
the four new cards answers 200, no console error; smoke `/about,/whats-new,/open-data,/source` 18/18 in three themes,
12/12 on the phone; type check 0 errors. A6a-07 marked `fixed` again with this note. Counts unchanged: 18 fixed, 1
deferred, 2 needs-owner.

## Left / for the coordinator

- Nothing in progress. Two findings wait on the owner (A10e-16, A12-18), one is deferred (A6a-32), as above.
- `build_state.json` has no `from` yet (written when build_all next builds a layer): until then songs, connections
  and full-text search are named in one line as having no record; afterwards each gets its row by itself.
- A rule to keep: a number on these pages goes through `<Fig>` (or `data-fig-text` / `data-id`); the flows fail otherwise.
