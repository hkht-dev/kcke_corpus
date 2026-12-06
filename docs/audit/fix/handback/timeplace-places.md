# Hand-back — timeplace-places (globe, places, place pages, mini map)

**Status: finishing** (second builder, 05:50 – 07:45 UTC on 6 Dec 2026; the first builder was stopped at 05:36 UTC by
a usage limit, its edits saved in commit 22a5f58). Final flow results and the hand-back message: see the end.

Owns `src/features/timeplace/{GlobePage,Globe3D,PlacesPage,PlacePage,MiniMap}.tsx`. Scratch folder
`/tmp/claude-0/s/770239987828/scratchpad/w5/timeplace-places`, ports 5314 and 5315.

## Findings (12): fixed 10, partly 2

| ID | status | what |
|---|---|---|
| A10b-32 | fixed (first builder) | the globe faces a place named in the address |
| A3b-13 | fixed (first builder) | the place-page map label counted from the records, as the tiles |
| A3b-14 | fixed (first builder; second builder 07:30) | filter, sort, grouping of /places and the tab and stay of a place page in the address; the place page's two quick writes no longer lose the tab |
| A3b-15 | fixed (first builder) | the mini map is one tab stop, the arrow keys walk the circles |
| A3b-33 | fixed (first builder) | the /places filter field readable at 375 px |
| A3b-10 | fixed (first builder) | the globe names the places with records but no stay |
| A3b-16 | fixed (first builder) | no "0 talks", the singular for one talk |
| A3b-24 | fixed (06:28) | hover label above the names, one label on the flat map, caption at 375 px, page names Globe / Places / Journeys |
| A9c-07 | fixed (06:31) | trimmed globe.gl module: /globe JavaScript 967 → 708 KB gzip |
| A3b-27 | fixed (07:11) | step "Month / Stay": the journey stay by stay, numbered stays of the month, `?stay=`, Copy link |
| A3b-17 | **partly** | the place page offers its guided journey; the other pages were asked of five packages (most have answered "done": see below) |
| A3b-30 | **partly** (07:33) | stays told, country grouping and filter, country / state / district entries named; left: a stay as a reading path (journey `?at=`, asked), photographs (no data) |

## Where the first builder stopped

It had marked seven findings fixed (05:24) and was in the middle of A9c-07: a build alias that swapped `globe.gl` for a
slim copy. Judged not sound and not finished: three.js's WebGPU renderer and TSL were still pulled in (the alias came
after the external check), and above all the published site is built by Lovable with its own build settings
(HANDOFF.md §9) — an alias in `vite.config.ts` would only have trimmed the local QA build. Replaced by a committed
module (below). Its nine flows were re-run on the present tree at 05:55: all passed.

## What the second builder did

- **A9c-07** — `scripts/vendor/globe_gl.mjs` (new) builds `src/features/timeplace/vendor/globe-gl.js` (new, generated,
  366 KiB: globe.gl and the small libraries it bundles, without `three/webgpu`, `three/tsl` and `h3-js`, which are
  replaced by stand-ins that throw if ever called; licence notices of the 29 packages inside, no e-mail address) and
  `globe-gl.d.ts` (the types of globe.gl). `Globe3D.tsx` imports it. `--check` says whether the module is current for
  the installed versions; release-ops runs it in `scripts/release/release.sh` and in the app checks (their answer,
  06:32). Measured on the QA build: /globe JavaScript 967.4 → 707.7 KB gzip (−27 %), the globe's chunk 1,974 → 1,030
  KB unpacked, the same 35 requests; checked in a real browser in the three themes (draws, names, hover label, click,
  play, flat map and back, no console error).
- **A3b-24** — the hover label is painted above the place names (`z-index` on the float tooltip and an isolated stage);
  one label on the flat map; the caption fits at 375 px; page names: `GalleryPage.tsx` h1 "Guided journeys" →
  "Journeys" (one Edit, note to home-journeys-network), `scripts/prerender.mjs` `/globe` h1 → "Globe" (one Edit).
  The flow `audit-globe-hover` was shown to tell the old rule from the new (old: names on top; new: the label).
- **A3b-27** — `GlobePage.tsx`: a "Step: Month / Stay" switch beside the speed. Stay by stay, Play and the two step
  buttons walk the stays of the travel record in order; the marker stands at the stay's place, the journey so far ends
  with the arrival there, and only the leg into the stay moves (from where it came); the legend says "stay n of m this
  month"; the side panel lists the month's stays, numbered, the one shown marked (`aria-current`), each a button, in a
  list of its own height so the page does not jump while the journey plays; the address keeps the stay
  (`?stay=<first day>`; a day inside a stay opens it); the shown stay is held as itself, not by its number, so a new
  time lens cannot swap it for another; a stay that reaches into the month shown keeps that month. "Copy link" (the
  explore views' `CopyViewLink`, imported, not edited) copies the address. On a place page, a stay's "This stay on the
  globe" opens the globe on that stay. Not added, on purpose: a page-wide Space key (Space scrolls the page; the
  focused Play button answers Space and Enter) and numbers drawn on the globe for a whole year (about 30 stays a year,
  many in the same cities).
- **A3b-30** — `/places`, "By country": a country heading among others narrows the list to that country (filter and
  `q=`). With index-a's new `kind` field (06:58), the twelve entries that name only a country, a state or a district
  are told as such on /places ("The state only: no town is named") and on their page ("They are filed under the
  district only…", "West Bengal is a state, not a town: it has no single point on the map", no globe link), instead
  of "This place has not been located on the map yet". Small wording on the place page: "in the UK", and a one-day
  span reads "Everything recorded at Nadia is dated 7 October 1974."
- **A3b-14 (addition)** — the place page's address writes start from the address they are about to make (as /places
  already did): the Letters tab and a stay chosen before the page drew again lost the tab (old build: `?stay=…`; new:
  `?tab=letters&stay=…`, three times each). Found because `audit-place-address` failed twice on this loaded machine.
- **For kg-atlas (A9d-25, its request)** — `MiniMap` takes `sizeKey`: "Circle sizes: 10 · 100 · 1,000 talks & letters"
  in the lower left corner, each circle drawn with the map's own scale; zoomed in, the circles grow and the key shows
  the smaller numbers that fit. `/places` passes it and titles its map "Where Śrīla Prabhupāda spoke and wrote ·
  circle size: …".
- **Flows** (`scripts/qa/flows/audit-timeplace-places.mjs`): added `audit-globe-hover`, `audit-globe-script`,
  `audit-globe-stay`, `audit-places-country`, `audit-places-key`; `audit-place-address` also checks "This stay on the
  globe".

## Files

- Mine, changed: `GlobePage.tsx`, `Globe3D.tsx`, `PlacesPage.tsx`, `PlacePage.tsx`, `MiniMap.tsx`; new:
  `src/features/timeplace/vendor/globe-gl.js` (generated — do not edit; run `node scripts/vendor/globe_gl.mjs`),
  `src/features/timeplace/vendor/globe-gl.d.ts`, `scripts/vendor/globe_gl.mjs`; the flow file above.
- Foreign, one small Edit each: `src/features/journeys/GalleryPage.tsx` (h1, A3b-24), `scripts/prerender.mjs`
  (`/globe` h1, A3b-24); by the first builder: `scripts/qa/flows/timeplace.mjs` (one line, A3b-14),
  `src/features/journeys/definitions.ts` (`placeJourneys`, A3b-17).
- Others' edits in my files, kept: letters-people (PlacePage: `ConstellationLink`, `recipientSlugs`), timeplace-days
  (PlacePage: recipient → person page; Globe3D: column height linear, A9d-12), home-journeys-network (Globe3D: the
  globe stops turning by itself after 5 s, A9b-26).

## Requests

Written by this package (`docs/audit/fix/requests/`):
- `index-a--…--A3b-13` — recordings in `places.json`, `kind` for regions: **done** by index-a (07:05); used here.
- `release-ops--…--A9c-07` — `globe_gl.mjs --check` in the release: **done** (06:32).
- `palette--…--A3b-17` — **done** (06:50). `timeplace-days--…--A3b-17` — **done** (06:37). `reader-books--…--A3b-17` —
  **done** (06:55). `talks-ui--…--A3b-17` — **done** (06:57). `reader-verse--…--A3b-17` — no answer in the file; the
  verse page shows its journey link (`VerseHub.tsx`). `home-journeys-network--…--A3b-17` (with §4: the journey page
  opening at a date, `?at=`, for a stay's reading path) — no answer in the file; the lookups it was asked for exist.
- `home-journeys-network--…--A3b-24` (note on its h1), `qa-flows--…--A3b-14` (note on one flow line).
- `talks-ui--…--A3b-18` (07:02, new) — `/qa?place=<slug>`, with the place-page link line ready for them.

Addressed to this package, all answered in their files: A10b-06 (letters-people), A9b-26 (home-journeys-network),
A3b-18 (timeplace-days: four decisions), A9d-25 (kg-atlas: built).

## Not checked

- Lovable's own build of the vendored module (plain ES; it imports only `three`, `three/*` and `d3`, already in the
  app): look at /globe once after the next release.
- Long tasks: the machine ran at load 60–90 on 4 cores; the weight was measured, the main-thread time was not.
- The 3D globe on a phone GPU; stay-by-stay play over the whole record at 0.5×.

## Next steps

- Upgrading globe.gl, three-globe, three-render-objects or three: `node scripts/vendor/globe_gl.mjs`, then commit the
  module (the release check stops otherwise).
- When the journey page opens at a date (`?at=`): the stay panel's "Read this stay in the guided journey" (one line in
  `PlacePage.tsx`), and A3b-30 can be closed. When `/qa` reads `?place=`: talks-ui adds the place-page link.

## Stopped at
(kept current while working) 07:40 — last flow runs (desktop and phone) and a check of the A3b-17 links in progress.
