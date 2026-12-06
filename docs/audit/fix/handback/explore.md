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

## Foreign files touched

By the first builder (small Edits): `src/features/lectures/LecturesPage.tsx`, `src/features/lectures/QaPage.tsx`,
`src/features/letters/LettersExplorer.tsx` (LensNotice in place of the lens banner), `src/features/timeplace/TimelinePage.tsx`
(empty state offers; lane row), `src/features/journeys/GalleryPage.tsx`, `src/features/lectures/YearCategoryChart.tsx`,
`src/features/embed/Configurator.tsx` (one-row scrolling rows on phones).

## Requests

- In: `requests/explore--sem--A10b-01.md` (sem builds `/meaning/map`; explore to add a hub tile instead of a second map).

## Not checked

## Next
