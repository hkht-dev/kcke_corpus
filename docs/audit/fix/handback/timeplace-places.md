# Hand-back — timeplace-places (globe, places, place pages, mini map)

**Status: in progress** (second builder, started 05:50 UTC on 6 Dec 2026; the first builder was stopped at 05:36 UTC
by a usage limit; its edits are in commit 22a5f58).

Owns `src/features/timeplace/{GlobePage,Globe3D,PlacesPage,PlacePage,MiniMap}.tsx`. Scratch folder
`/tmp/claude-0/s/770239987828/scratchpad/w5/timeplace-places`, ports 5314 and 5315.

## Findings (12)

| ID | status | note |
|---|---|---|
| A10b-32 | fixed (first builder) | globe faces a place named in the address |
| A3b-13 | fixed (first builder) | place-page map label counted from the records, as the tiles |
| A3b-14 | fixed (first builder) | filter, sort, grouping of /places and the tab of a place page in the address |
| A3b-15 | fixed (first builder) | mini map is one tab stop, arrow keys walk the circles |
| A3b-33 | fixed (first builder) | /places filter field readable at 375 px |
| A3b-10 | fixed (first builder) | globe names the places with records but no stay |
| A3b-16 | fixed (first builder) | no "0 talks" wording, singular for one talk |
| A3b-17 | open — to mark partly | place page offers its guided journey; other pages: requests written |
| A9c-07 | open — being verified | trimmed globe.gl module (vendor/globe-gl.js) in place: Globe3D chunk 1,974 → 1,030 KB, gzip ≈ 553 → 282 KB |
| A3b-24 | open — being checked | hover label above names, one label on flat map, caption at 375 px, page names (Globe, Places, Journeys) |
| A3b-27 | open — being checked | speed control and follow camera built; day travel and directed route not yet |
| A3b-30 | open — being checked | stay panel and "By country" built |

## Done by this (second) builder so far

- Checked the first builder's work on the present tree: its nine flows pass (desktop), 05:55.
- A9c-07: `scripts/vendor/globe_gl.mjs` (new) builds `src/features/timeplace/vendor/globe-gl.js` (new, 366 KiB, with
  the licence notices of the 29 packages inside, no e-mail address) and `globe-gl.d.ts` (types from globe.gl);
  `Globe3D.tsx` imports it. Why not a build alias: Lovable does not use this repository's `vite.config.ts`
  (HANDOFF.md §9), so only a committed module reaches the published site.
- A3b-24: `src/features/journeys/GalleryPage.tsx` h1 "Guided journeys" → "Journeys" (one Edit; note to
  home-journeys-network), `scripts/prerender.mjs` `/globe` h1 → "Globe" (one Edit).

## Stopped at
(kept current while working)
