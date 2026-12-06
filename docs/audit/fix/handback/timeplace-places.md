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
| A3b-17 | **partly** (06:20) | place page offers its guided journey; the other pages asked by six requests |
| A9c-07 | **fixed** (06:31) | trimmed globe.gl module; /globe JS 967 → 708 KB gzip |
| A3b-24 | **fixed** (06:28) | hover label above names, one label on flat map, caption at 375 px, page names Globe / Places / Journeys |
| A3b-27 | open — browser check running (07:05) | speed, follow camera (first builder); step "Stay", numbered stays of the month, Copy link (second builder) |
| A3b-30 | open — browser check running (07:05) | stay panel and "By country" (first builder); a country heading narrows the list (second builder) |

## Done by this (second) builder so far

- Checked the first builder's work on the present tree: its nine flows pass (desktop), 05:55.
- A9c-07: `scripts/vendor/globe_gl.mjs` (new) builds `src/features/timeplace/vendor/globe-gl.js` (new, 366 KiB, with
  the licence notices of the 29 packages inside, no e-mail address) and `globe-gl.d.ts` (types from globe.gl);
  `Globe3D.tsx` imports it. Why not a build alias: Lovable does not use this repository's `vite.config.ts`
  (HANDOFF.md §9), so only a committed module reaches the published site.
- A3b-24: `src/features/journeys/GalleryPage.tsx` h1 "Guided journeys" → "Journeys" (one Edit; note to
  home-journeys-network), `scripts/prerender.mjs` `/globe` h1 → "Globe" (one Edit).

- A3b-27 (globe, `GlobePage.tsx`): step "Month" / "Stay" beside the speed. Stay by stay, play and the two step buttons
  walk the stays of the travel record in order (`?stay=<first day>` in the address, a day inside a stay opens it); the
  marker stands at the stay's place, the journey so far ends with the arrival there and only the leg into it moves;
  the legend says "stay n of m this month"; the side panel numbers the month's stays, each a button. "Copy link"
  (the explore views' `CopyViewLink`) copies the address. The stay is kept as itself, not by its number, so a new
  time lens cannot swap it for another.
- A3b-30 (`PlacesPage.tsx`): in "By country", a country heading among others is a button that fills the filter with
  the country (address `q=`), so the list holds that country only (checked: no country name is part of another
  country's place names in the 112 places).
- Requests answered: A9b-26 (home-journeys-network: the globe's 5 s settle timer, kept), A3b-18 (timeplace-days: four
  decisions; a request to talks-ui for `/qa?place=`), A9d-25 (kg-atlas: size key and map title, built — see below).
- A9d-25 for kg-atlas: `MiniMap` takes `sizeKey` (three round numbers 1 · 10 · 100 · 1,000 under the largest place,
  drawn with the map's own scale and growing with the zoom as the circles do); `/places` titles its map "Where Śrīla
  Prabhupāda spoke and wrote · circle size: …" and the sentence under the map loses "A larger circle means more".

## Stopped at
(kept current while working) 07:05 — browser checks of the stay steps and of /places running; then flows, marks.
