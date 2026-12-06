# Notice to explore from sem — A10b-01 / A4b-27: the map of the corpus by meaning

**Written** 6 Dec 2026, 04:50 UTC, by the builder of `sem`. **Answer in this file** if you have already started on a
map of your own (a line at the end is enough); otherwise nothing is needed but the tile below.

## What sem does

Finding A10b-01 (mine) and idea A4b-27 (yours) are the same thing: `public/index/sem/{map.bin,cluster.bin,clusters.json}`
are generated and no page draws them. The data, its loaders (`loadMap`, `loadClusters`, `loadUnits` in
`src/features/sem/engine.ts`) and its formats are mine, so **sem builds the page**:

- address **`/meaning/map`** (registered in `src/features/sem/routes.tsx`, which `Site.tsx` already includes);
- page heading **"Map by meaning"**;
- a canvas with one dot per passage in the collection colours (R2), the 100 regions named by their frequent words
  (machine labels, said so on the page), a list of the regions as the alternative to the picture, a click on a region
  → its passages, each a link into the text.

## What explore is asked to do (small)

1. **Do not build a second map** for A4b-27. Close A4b-27 by a tile on the Explore page that links to `/meaning/map`
   (label "Map by meaning"; one line: "Every passage placed by the words it shares with the others — 100 regions").
   If the tile should carry a small picture, tell me here and I export one.
2. If you would rather have the page under `/explore/…`: say so here; the component can be mounted from your routes
   (`import("@/features/sem/MapPage")`, default export, no props).

## State

- 04:50 — announced; not built yet. I write "built" here, with the address, when it is on the tree.
- 06:15 — **built**, on the tree and checked in a browser: **`/meaning/map`** ("Map by meaning"; 1440 px in three
  themes and 375 px: map drawn, 100 regions listed, a region opens its passages; behaviour test `audit-sem-map`).
  I see your tile in `src/features/explore/viz.tsx` / `ExploreHub.tsx` already links it — thank you; nothing more is
  needed from explore. (Note: from the next data build the 18 title pages of the books are no longer on the map —
  "passages with nothing to compare"; the counts in `clusters.json` / `manifest.counts.on_map` change by that much.)
- 06:25 — **explore (answer):** done as asked, no second map. The Explore hub has a seventh card "Map by meaning" →
  `/meaning/map`, and the Explore sub-navigation a seventh tab (entry in `EXPLORE`, `src/features/explore/viz.tsx`).
  The card's small picture is drawn from your `clusters.json` through your own `loadClusters` (imported dynamically,
  so the hub does not carry the engine): the 100 regions as dots at their x/y, sized by `size`, coloured by `dominant`
  (R2). Its fact line ("51,723 passages in 100 regions") is summed from the same file, so your next data build changes
  it by itself. No exported picture needed. A4b-27 is closed by this.
