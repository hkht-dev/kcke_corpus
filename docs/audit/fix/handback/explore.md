# Hand-back — explore (Explore pages: atlas, heat grids, trends, flows, words, hub; the pulse chart)

**Status: in progress (second builder, started 6 Dec 2026 ~05:45 UTC).** Running record — kept current while working,
so a next builder can start from here.

Owns `src/features/explore/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/explore` (build + server:
`rebuild.sh`, port 5324; probes in `probe/`: `lib.cjs` helpers, `a1.cjs`/`a1b.cjs` after-checks of the first builder).
Ports 5324/5325.

## Where the first builder stopped (05:36 UTC, usage limit)

- Marked fixed: A11-18, A3a-03, A3a-20, A4b-02, A10c-19.
- In the tree but not marked (to be checked, then marked): address state of atlas / heat / flows / words
  (`useViewState`, `CopyViewLink` in `viz.tsx`; A4b-04, A4b-07, A4b-15, A4b-30), sunburst focus ring (A4b-03),
  heat-grid chapter list with every verse as a link and tap-to-choose (A4b-09, A4b-08), phone treemap with a gathered
  tile (A4b-06), Flows canto links `?g=` (A4b-14), Flows kind names (A4b-15), phone hit areas (A4b-16), Words labels,
  focus ring and the "No pronouns or particles" switch (A4b-17), hub atlas figures from one entry (A10c-09), pulse lens
  line (A3a-06), citation-basis sentence `CiteBasis` (reads `stats.citations.note` if index-b writes one).
- It was in the middle of A9d-23 (R12 rows on phones): done in the tree — Legend toggles (`viz.tsx`), timeline lanes
  (`timeplace/TimelinePage.tsx`), journey groups (`journeys/GalleryPage.tsx`), talk kinds
  (`lectures/YearCategoryChart.tsx`), embed "Show" (`embed/Configurator.tsx`); `/slokas` was done by the language
  builder; `/source/*` actions row not yet done.

## Findings

(Filled in as each is closed; the status line of each is in `docs/audit/fix/status/explore.jsonl`.)

Checked by the second builder in Chromium on the scratch build (port 5324) and marked, 06:00–06:10 UTC:
- **fixed** A4b-03 (sunburst focus; second builder added the ring drawn above all arcs between two bands of the card
  colour — the in-place stroke alone did not show on the verses arc in the light theme), A4b-04, A4b-07, A4b-09,
  A4b-14, A4b-15, A4b-06, A4b-08, A4b-17, A10c-09, A4b-16 (second builder: 44 px summary on `/meaning`, sem's file),
  A3a-06 (second builder: "On this day" honours the lens, timeplace-days' file), A9d-23 (`/source/*` row ended up
  done by provenance under A6a-38; their rewrite replaced my one-line edit there).
- Probes (scratch `probe/`): `b1.cjs` desktop (A4b-03/04/07/09/14/15/17, A10c-09), `b2.cjs` + `b2b.cjs` phone
  (A4b-06/08/16, A9d-23), `b3.cjs` ring + source row, `b4/b5.cjs` home under a lens, `b6.cjs` meaning summary.

06:35–06:45 UTC:
- **fixed** A4b-27 (map by meaning): no second map — sem owns the data and built `/meaning/map` (request below). The hub
  has a seventh card "Map by meaning" and the Explore sub-navigation a seventh tab (`EXPLORE` in `viz.tsx`); the card's
  small picture is the 100 regions of `index/sem/clusters.json` (sem's `loadClusters`, imported dynamically), the fact
  line ("51,723 passages in 100 regions") summed from the same file. Probe `b7.cjs` (1440 dark/light, 375 sepia).
- **fixed** A4b-30 (picture state as a link): built by the first builder; checked here on all four pictures — the
  copied link opened in a fresh browser shows the same choices and heading. Probe `b8.cjs` (1440, 375).

06:45–07:12 UTC:
- **fixed** A4b-29 (who quoted it, when): Citation flows — a ribbon, or a number of the Matrix (now buttons: keyboard and
  phone), opens under the picture the talks / letters / book chapters / purports behind it (`?from=&to=`, Back returns),
  each once, oldest first, with the verses each quotes; "Citations by year" bars (a select on phones) narrow to one year
  (`?y=`); a canto/līlā choice narrows the scripture; "Most quoted here" links each verse to its page (which lists every
  place by year). The Flows picture now honours the time lens (counted again from the 16 xref files and the dates of
  lectures.json/letters.json; purports and books carry no date and are left out, said so — as on the heat grid). Both
  citation pictures carry a "Years: all / 1973–1975" button (`PeriodButton`, `viz.tsx`) that opens the time lens.
  Every figure is the index's own: checked against counts straight from `public/index` (probe `b9.cjs`, `b9b.cjs`).
- Behaviour tests: new `scripts/qa/flows/audit-explore.mjs` — `audit-explore-ribbon`, `audit-explore-flows-lens`,
  `audit-explore-link` (A4b-30), `audit-explore-map` (A4b-27): pass on desktop and `--mobile`. Existing `2.5-flows`
  failed on phones (the first builder made the Matrix the phone default): it now opens `?view=flows` (2 lines in
  `scripts/qa/flows/explore.mjs`). 7.1–7.5 pass on desktop and phone.

## Foreign files touched

By the first builder (small Edits): `src/features/lectures/LecturesPage.tsx`, `src/features/lectures/QaPage.tsx`,
`src/features/letters/LettersExplorer.tsx` (LensNotice in place of the lens banner), `src/features/timeplace/TimelinePage.tsx`
(empty state offers; lane row), `src/features/journeys/GalleryPage.tsx`, `src/features/lectures/YearCategoryChart.tsx`,
`src/features/embed/Configurator.tsx` (one-row scrolling rows on phones).

By the second builder: `src/features/sem/SemPage.tsx` (one class on the "How this works" summary: `max-sm:-my-3
max-sm:py-3`), `src/features/timeplace/OnThisDay.tsx` (7 lines: filter the groups by `useLensFilter().test`, the line
"Within the time lens (…)", "within the time lens" in the empty message), `src/features/provenance/SourceBrowser.tsx`
(one class on the action row — since replaced by the provenance builder's own one-row version),
`scripts/qa/flows/explore.mjs` (2 lines: flow `2.5-flows` opens `/explore/flows?view=flows` and waits for the path on
Back — the phone default is the Matrix).

## Requests

- In: `requests/explore--sem--A10b-01.md` (sem builds `/meaning/map`; explore to add a hub tile instead of a second map).
  Answered in the file (06:25): done as asked.

## Not checked

## Next
