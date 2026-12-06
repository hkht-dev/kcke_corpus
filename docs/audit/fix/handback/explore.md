# Hand-back — explore (Explore pages: atlas, heat grids, trends, flows, words, hub; the pulse chart)

**Status: done — 22 of 22 findings fixed** (`python3 scripts/audit/slice.py explore --open` shows none). Two builders:
the first stopped at 05:36 UTC (usage limit; its work saved in 22a5f58); the second (this record) worked 05:45–08:12
UTC, checked and marked the first builder's work, finished it and closed the rest, then did what design-ui's and
design-css's requests asked (below). Every status line, with how it was checked, is in `docs/audit/fix/status/explore.jsonl`.

Owns `src/features/explore/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/explore` (build + server:
`rebuild.sh`, port 5324 — stopped at the end; probes in `probe/`, screenshots in `shots/`). Port 5325 not used.

## Where the first builder stopped (05:36 UTC, usage limit)

- Marked fixed: A11-18, A3a-03, A3a-20, A4b-02, A10c-19.
- In the tree but not marked: the address state of atlas / heat / flows / words (`useViewState`, `CopyViewLink` in
  `viz.tsx`), the sunburst focus ring, the heat-grid chapter list and tap-to-choose, the phone treemap, the Flows canto
  links and kind names, the phone hit areas, the Words labels and switch, the hub atlas figures, the pulse lens line,
  the citation-basis sentence `CiteBasis`. It was in the middle of A9d-23 (rows on phones). All of it was sound: checked
  in a browser, finished where needed, and marked (below).

## Findings — what was done and how it was checked

All checked in Chromium (Playwright) on the second builder's own production build (`BUILD_COPY_PUBLIC=0 PRERENDER=0`),
at 1440 px and 375 px, in the three themes where colour mattered.

- **First builder's work, checked and marked by the second (06:00–06:10):** A4b-03 (sunburst focus — the second
  builder added a ring drawn above all arcs between two bands of the card colour: the stroke alone did not show on the
  verses arc in the light theme), A4b-04, A4b-07, A4b-09, A4b-14, A4b-15, A4b-06, A4b-08, A4b-17, A10c-09, A9d-23 (the
  `/source/*` row was finished by provenance under A6a-38). Finished by the second builder in other packages' files:
  A4b-16 (44 px "How this works" on `/meaning`), A3a-06 ("On this day" honours the time lens).
- **A4b-27 map by meaning** — no second map: sem owns the data and built `/meaning/map` (request below). The hub has a
  seventh card "Map by meaning" (a small picture of the 100 regions of `index/sem/clusters.json`, read through sem's
  `loadClusters`; the line "51,723 passages in 100 regions" summed from the same file) and the Explore sub-navigation a
  seventh tab.
- **A4b-30 picture state as a link** — built by the first builder; checked on all four pictures: the copied link,
  opened in a fresh browser, shows the same choices and heading.
- **A4b-29 who quoted it, when** — Citation flows: a ribbon, or a number of the Matrix (now buttons, for the keyboard
  and phones), opens under the picture the talks / letters / book chapters / purports behind it (`?from=&to=`; Back
  returns to it), each once, oldest first, with the verses each quotes; "Citations by year" bars (a select on phones)
  narrow it to one year (`?y=`); a canto/līlā choice narrows the scripture; "Most quoted here" links each verse to its
  page, which lists every place by year. The Flows picture honours the time lens now (counted again from the 16 xref
  files with the dates of lectures.json/letters.json; purports and books carry no date and are left out, said so — as
  on the heat grid). Both citation pictures carry a "Years: all / 1973–1975" button (`PeriodButton`, `viz.tsx`) that
  opens the time lens. Every figure was compared with a count made straight from `public/index` (all equal; counted
  again at 07:55 on the index rebuilt at 06:58, whose talk kinds moved some figures: e.g. Morning walks → SB 726
  citations in 314 talks, Other talks → Bg. 1,705 in 213; under 1973–1975 all 15 matrix numbers). The status line
  of A4b-29 carries the new figures.
- **A3a-26 two periods** — `/explore/trends` has a card "Two periods side by side": two spans of whole years in the
  address (`?a=1968-1969&b=1975-1976`; default the two halves 1966–1971 / 1972–1977), talks by kind with shares,
  letters, words (each also "a year"), the mix of the kinds as two bars, the five places of the most talks and the five
  people who received the most letters; "Period B: the years of the time lens"; "Set as time lens" for each period.
  All figures equal to counts from lectures.json/letters.json. Not included: most-cited verses and themes of a period.
- **A9b-33, chart part (request from highlights, not my finding)** — `/explore/words` is one Tab stop (roving focus:
  arrows from word to word by frequency, Home/End, Enter opens); answered in the request file.
- **design-ui's request (A9d-11 / A9d-06, 07:45; not my findings)** — the seven tiles of "What the sources leave open"
  (`/explore/trends`) are `<Stat size="sm">`; the five hand-written small caps of `/explore/flows` (Matrix heads, the
  two headings of the list behind a number) are `.label`. On the way: the three column heads of the Sankey ran
  together on a phone ("…SCRIPTURE CITEDCANTO OR LĪLĀ", 2 px and −1 px apart): the middle one reads "Scripture" below
  560 px (now 22 px and 19 px apart).
- **design-css's request (A9b-16, 07:55; not my finding)** — links inside the sentences of a card's foot are underlined:
  `ViewFoot` (`viz.tsx`) puts its text in a `<p>` (the base rule of `index.css` underlines links in a `p`) and takes
  block content as `more` (the "Left out" fold of Words); the foot of "What the sources leave open" is a `<p>`;
  `hover:underline` gone from "About", "Data files" (Trends) and "Songs" (Atlas). axe `link-in-text-block`: 0 nodes on
  the hub, atlas, heat grid, trends, flows (also with a list open) and words, dark and light, 1440 and 375 px.

Behaviour tests: new `scripts/qa/flows/audit-explore.mjs` — `audit-explore-ribbon`, `audit-explore-flows-lens`
(A4b-29), `audit-explore-link` (A4b-30), `audit-explore-periods` (A3a-26), `audit-explore-words-keys` (A9b-33),
`audit-explore-map` (A4b-27); they count from the index at run time. Final run (08:09, after both requests): these
and `2.5-flows`, `7.1-atlas`, `7.2-heat`, `7.3-trends`, `7.4-words`, `7.5-hub` — 12/12 pass on desktop, 11/11 on
`--mobile` (the keyboard one is desktop only). Page test `smoke.mjs --only /explore`: 32/32 (dark, light; desktop,
mobile). Type check of the whole tree (`npx tsc --noEmit -p .`, 08:10): 0 errors. (One run at 08:05 failed `7.5-hub`
on the home page: `404 /index/onthisday/12-06.json` — a build that caught timeplace-days' `dayData.ts` half-way
through an edit while the index was being rebuilt; rebuilt from the tree at 08:08, it passes. Not explore's.)

## Foreign files touched (small exact edits)

By the first builder: `src/features/lectures/LecturesPage.tsx`, `src/features/lectures/QaPage.tsx`,
`src/features/letters/LettersExplorer.tsx` (LensNotice in place of the lens banner), `src/features/timeplace/TimelinePage.tsx`
(empty state offers; lane row), `src/features/journeys/GalleryPage.tsx`, `src/features/lectures/YearCategoryChart.tsx`,
`src/features/embed/Configurator.tsx` (one-row scrolling rows on phones).

By the second builder: `src/features/sem/SemPage.tsx` (one class on the "How this works" summary, `max-sm:-my-3
max-sm:py-3` — still there at 07:20 after sem's later edits), `src/features/timeplace/OnThisDay.tsx` (7 lines: the
groups filtered by `useLensFilter().test`, the line "Within the time lens (…)"), `src/features/provenance/SourceBrowser.tsx`
(one class — since replaced by the provenance builder's own one-row version), `scripts/qa/flows/explore.mjs` (2 lines:
`2.5-flows` opens `/explore/flows?view=flows` and waits for the path on Back, because the phone default is the Matrix —
the flow failed on `--mobile` before).

## Requests

- In: `requests/explore--sem--A10b-01.md` (sem builds `/meaning/map`; explore adds a hub card instead of a second map).
  Answered there (06:25): done as asked.
- In: `requests/explore--highlights--A9b-33.md` (the words bubble chart: one Tab stop). Answered there (07:35): done.
- In: `requests/explore--design-ui--A9d-11.md` (Stat tiles in Trends; `.label` in Flows and in `GlobePage.tsx`).
  Answered there (08:00): done in explore's files. `GlobePage.tsx` is timeplace-places' file
  (`src/features/timeplace/`; that builder handed back at 07:50): not touched — its two strings are the globe's date
  read-out in accent caps, so the choice (`.label text-accent`?) stays with design-ui's A9d-06 or the coordinator.
- In: `requests/explore--design-css--A9b-16.md` (links in the foot of a card, "no answer needed; tell the
  coordinator"). Answered there (08:10): in — see above. design-css's A9b-16 can drop `/explore/trends` from what is
  left (its own status line still says 2 nodes there).
- Out: none. No data fault was found in the index; the figures are read as the index gives them (the count of
  citations includes both transcript files of a recording kept twice — the panel says so; that is the index's to change).

## Not checked

- Safari / Firefox (Chromium only). The pictures with a screen reader (only the accessible names and the focus order
  were checked).
- The time-lens popover opened from the page's "Years" button under the lock (checked on the open scratch build).

## Notes for the coordinator

- The hub's heading is "Explore hub" (renamed by another builder to match the nav label); accepted.
- The command palette's list of Explore views (palette builder, A10a-12) may want the new "Map by meaning"
  (`/meaning/map`) entry, which is in `EXPLORE` (`viz.tsx`).
- sem's next data build takes the 18 title pages off the map: the hub card's figures follow by themselves.
- New address keys: `/explore/flows?from=&to=&y=`, `/explore/trends?a=&b=`.
- The two small caps of `src/features/timeplace/GlobePage.tsx` (~341, ~347) named in design-ui's request to explore
  are still hand-written: they need an owner (design-ui under A9d-06, or timeplace-places).
- Figures named in status lines marked before 06:58 are those of the index of that hour; the index was rebuilt at
  06:58 and the pages follow it by themselves (the behaviour tests count from it at run time).

## Next

Nothing open in this package.
