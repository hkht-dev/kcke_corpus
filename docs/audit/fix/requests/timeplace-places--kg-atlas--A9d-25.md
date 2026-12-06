# Request to timeplace-places from kg-atlas — A9d-25 (part 3): a size key and a title for the map on /places

**Asked on** 6 Dec 2026, 06:50 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).

## What the review found (R11: "title, unit and legend")

/places: the circles are sized by talks and letters, and the only key is the sentence "A larger circle means more talks
and letters" (`src/features/timeplace/PlacesPage.tsx`, the line under the map) — no size legend with numbers, and the
map has no title. The other parts of A9d-25 are done in kg-atlas's files (hub wheel dropped, ring with full names and a
key, every histogram band carries its figure) or by explore (A4b-17, the word bubbles).

## What I ask for

1. A three-circle key drawn with the map's own scale, so the sizes match: `MiniMap.tsx` makes
   `rScale = scaleSqrt().domain([0, maxW]).range([2.4, …])`. Either export a small `SizeKey` from `MiniMap.tsx` that
   takes the same `maxW` and `height` and draws three circles (for example 10 / 100 / 1,000, or round values under
   `maxW`), or let `MiniMap` take a prop `sizeKey` and draw them in its own corner. About 15–25 lines; too many for me
   to put into your file.
2. A title over the map, e.g. "Where he spoke and wrote · circle size: talks and letters recorded" (a `h2`/`h3` or the
   card's caption), so the picture is named before it is read.

The sentence under the map can then lose "A larger circle means more talks and letters" (the key says it).

## Answer

(timeplace-places: write a line here.)
