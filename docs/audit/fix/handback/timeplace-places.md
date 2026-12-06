# Hand-back — timeplace-places (globe, places, place pages, mini map)

**Status: done** — 6 Dec 2026, 08:52 UTC (second run). Second builder, from 05:50 UTC, handed back at 07:50; the first
builder was stopped at 05:36 UTC by a usage limit (its edits saved in commit 22a5f58). Second run: begun at 08:07 in
another account's session that ended at about 08:25 (its work saved in commit f34478e013, 08:18), continued and
finished from 08:47 in this one — see "Second run" below.

Owns `src/features/timeplace/{GlobePage,Globe3D,PlacesPage,PlacePage,MiniMap}.tsx`. Scratch folder
`/tmp/claude-0/s/770239987828/scratchpad/w5/timeplace-places` (browser scripts and results); ports 5314 and 5315
(servers stopped at the end).

## Findings (12): fixed 12

| ID | status (time of the mark, UTC) | what |
|---|---|---|
| A10b-32 | fixed (05:24, first builder) | the globe faces a place named in the address |
| A3b-13 | fixed (05:24, first builder) | the place-page map label counted from the records, as the tiles |
| A3b-14 | fixed (05:24 first builder; 07:23 addition) | /places filter, sort, grouping and a place page's tab and stay in the address; two quick writes on a place page no longer lose the tab |
| A3b-15 | fixed (05:24, first builder) | the mini map is one tab stop, the arrow keys walk the circles |
| A3b-33 | fixed (05:24, first builder) | the /places filter field readable at 375 px |
| A3b-10 | fixed (05:24, first builder) | the globe names the places with records but no stay |
| A3b-16 | fixed (05:24, first builder) | no "0 talks", the singular for one talk |
| A3b-24 | fixed (06:26) | hover label above the names, one label on the flat map, caption at 375 px, page names Globe / Places / Journeys |
| A9c-07 | fixed (06:27) | trimmed globe.gl module: /globe JavaScript 967 → 708 KB gzip |
| A3b-27 | fixed (07:11) | step "Month / Stay": the journey stay by stay, the month's stays numbered, `?stay=`, Copy link |
| A3b-17 | fixed (07:44) | place, year, verse and book pages lead to their journeys (this package: the place page; the others by their owners on request) |
| A3b-30 | fixed (08:52, second run; partly at 07:26) | stays told, country grouping and filter, country / state / district entries named; a stay "as a reading path": the journey page opens at a date (`?at=`) and the stay panel links to it; photographs and temple history: no data in the corpus |

## Second run (08:07–08:25 in another account's session; 08:52 finished here)

Task: `?at=<date>` on journey pages and the stay link (A3b-30); GlobePage's two hand-written small caps → `.label`
(A9d-06, design-ui's, note in `explore--design-ui--A9d-11.md`).

- **Found in the tree** (saved at 08:18, nothing recorded yet): `src/features/journeys/JourneyPage.tsx` (foreign,
  home-journeys-network's; 47 lines, the coordinator's task) — `stopAt()` and the `?at=` block: the stop of that day,
  else the first after it, marked (`aria-current="step"`, accent border, "From <day>" on `StopRow`) and brought into view
  when the reader arrives by a link, not on Back / Forward / reload, and no longer once the reader scrolls, taps or
  presses a key; a malformed, impossible or too-late day opens at the start; progress untouched. `PlacePage.tsx`: the
  stay panel's "Read this stay in the guided journey" → `/journeys/in-<slug>?at=<first day>`. Flows `audit-journey-at`,
  `audit-journey-at-start`. The GlobePage strings had been made plain `.label` (08:22), dropping the accent.
- **Done here:** the stay link only for a stay with a record of its own (a stay without one would open the journey at a
  later visit; the present index has none, so a guard); GlobePage ~341 and ~347 → `label … text-accent` (the accent
  marks where the journey stands, as the legs and the months so far; `.label` alone made it faint). A3b-30 marked fixed.
  Answers appended to `home-journeys-network--timeplace-places--A3b-17.md` (§4 built) and `explore--design-ui--A9d-11.md`
  (GlobePage done; for design-ui's A9d-06 count).
- **Checked:** QA build 08:48 on port 5502. Flows `audit-journey-at`, `audit-journey-at-start`, `audit-place-address`,
  `audit-globe-stay` pass on desktop and on the phone (`--mobile`); the whole flow file 15/15 on desktop (the phone-only
  one skipped). Playwright (`readout.cjs` in `/tmp/claude-0/s/494554464780/scratchpad/b/timeplace-places/`): the read-out
  at 1440 and 375 in dark, light, sepia — 11 px / 12 px, accent colour of each theme, no console error. `npx tsc --noEmit
  -p .`: no error in timeplace or journeys (two in `src/features/ask/AskPage.tsx`, another builder's edit in progress).

## Where the first builder stopped, and what became of it

It had marked seven findings fixed (05:24) and was in the middle of A9c-07 with a build alias that swapped `globe.gl` for
a slim copy. Not sound, and taken out: three.js's WebGPU renderer and TSL still came in (the alias acted after the
external check), and the published site is built by Lovable with its own build settings (HANDOFF.md §9), so an alias in
`vite.config.ts` would only have trimmed the local QA build. Replaced by a committed module (below). Its flows were
re-run on the present tree at 05:55: all passed. Its request files were complete.

## What the second builder did

- **A9c-07** — `scripts/vendor/globe_gl.mjs` (new) builds `src/features/timeplace/vendor/globe-gl.js` (new, generated,
  366 KiB: globe.gl and the libraries it bundles, without `three/webgpu`, `three/tsl` and `h3-js`, which become
  stand-ins that throw if ever called; the licence notices of the 29 packages inside; no e-mail address) and
  `globe-gl.d.ts` (globe.gl's own types). `Globe3D.tsx` imports it. `node scripts/vendor/globe_gl.mjs --check` says
  whether the module matches the installed versions; release-ops runs it in `scripts/release/release.sh` and the app
  checks (their answer, 06:32).
- **A3b-24** — the hover label is painted above the place names (z-index of the float tooltip, isolated stage); one label
  on the flat map; the caption fits at 375 px; page names: `src/features/journeys/GalleryPage.tsx` h1 "Guided journeys"
  → "Journeys" and `scripts/prerender.mjs` `/globe` h1 → "Globe" (one Edit each; note to home-journeys-network).
- **A3b-27** — `GlobePage.tsx`: "Step: Month / Stay" beside the speed. Stay by stay, Play and the two step buttons walk
  the stays of the travel record in order; the marker stands at the stay's place, the journey so far ends with the
  arrival there and only the leg into the stay moves, from where it came; the legend says "stay n of m this month";
  the side panel lists the month's stays, numbered, the one shown marked (`aria-current="step"`), each a button, in a
  list of its own height (the page does not jump while the journey plays; the shown stay is kept in view inside the
  list); the address keeps the stay (`?stay=<first day>`; a day inside a stay opens it). The shown stay is held as
  itself, not by its number, so a change of the time lens cannot swap it for another; a stay that reaches into the
  month shown keeps that month. "Copy link" (`CopyViewLink`, imported from `src/features/explore/viz.tsx`, not
  edited) copies the address. On a place page a stay's "This stay on the globe" opens the globe on it. Not added, on
  purpose: a page-wide Space key (Space scrolls the page; the focused Play button answers Space and Enter) and numbers
  drawn on the globe for a whole year (about 30 stays a year, many in the same cities: the numbers would pile up).
- **A3b-30** — `/places`, "By country": a country heading among others narrows the list to that country (the filter
  field and `q=`; no country name is part of a place name of another country). With index-a's new `kind` field, the
  twelve entries that name only a country, a state or a district say so on /places ("The state only: no town is
  named") and on their page ("They are filed under the district only…", "West Bengal is a state, not a town: it has
  no single point on the map", no globe link) instead of "This place has not been located on the map yet". Wording:
  "4 places in the UK"; a one-day span reads "Everything recorded at Nadia is dated 7 October 1974."
- **A3b-14, addition** — the place page's address writes now start from the address they are about to make, as /places
  already did; the Letters tab and a stay chosen before the page drew again used to lose the tab. Found because
  `audit-place-address` failed twice on this loaded machine.
- **A3b-17** — nothing more to build here: the answers of timeplace-days, reader-books, talks-ui and palette, and the
  verse page's link, were checked in the browser and the finding closed.
- **kg-atlas's request (its A9d-25)** — `MiniMap` takes `sizeKey`: "Circle sizes: 10 · 100 · 1,000 talks & letters" in
  the lower left corner, each circle drawn with the map's own scale; zoomed in, the circles grow and the key shows the
  smaller numbers that still fit. `/places` passes it and titles its map "Where Śrīla Prabhupāda spoke and wrote ·
  circle size: the talks and letters recorded there"; the sentence under the map lost "A larger circle means more…".
- **Flows** (`scripts/qa/flows/audit-timeplace-places.mjs`): new `audit-globe-hover`, `audit-globe-script`,
  `audit-globe-stay`, `audit-places-country`, `audit-places-key`; `audit-place-address` also checks "This stay on the
  globe".

## Checked, and how

- Type check: the shared loop's run of 07:44:29 UTC (after the last save) — whole tree, 0 errors.
- QA build `BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build` (07:28), served by `scripts/qa/serve.mjs` on 5314.
- Flows on that build: phone (`--mobile`) 12/12 passed (two desktop-only skipped); desktop 12/13 passed in a run with
  two flows at a time at load 70–120 — `audit-globe-stay` timed out clicking "Next stay" beside another 3D globe; it
  passed alone, and passed beside two 3D flows once its step buttons are pressed with the keyboard (now in the flow).
- Playwright scripts in the scratch folder, on the same build, at 1440 × 900 and 375 × 812, no console error in any:
  `staystep.cjs` (Stay at July 1975 → Denver 27 Jun – 3 Jul "stay 1 of 9"; Next → Chicago with "4 Jul Denver →
  Chicago"; the 3rd listed stay → Philadelphia; Previous keeps July; 4× play into August with the list keeping the
  current stay in view; `?stay=1971-03-20` → Bombay 10 Mar – 1 May 1971; scrubber; Month drops `?stay=`; 44 px
  targets on the phone); `country.cjs` (India heading → `q=India`, 37 places, India alone, cleared → 25 countries;
  size key 3.7 / 6.5 / 15.2 px beside Hong Kong (11) 3.8, Tokyo (107) 6.6, Los Angeles (1,883) 20 px; zoomed key
  1 / 10 / 100); `regions.cjs` (India, West Bengal, Nadia, England, Fiji, London); `tabstay2.cjs` (tab and stay in one
  moment, three times: old build `?stay=…` only, new build `?tab=letters&stay=…`); `a3b17.cjs` (five pages → their
  journeys, none "not found"); earlier `globe3d.cjs` (A9c-07 in the three themes) and
  `docs/audit/tools/perf_measure.cjs --phases weight --only /globe` (967.4 → 707.7 KB gzip).

## Files

- Mine, changed: `GlobePage.tsx`, `Globe3D.tsx`, `PlacesPage.tsx`, `PlacePage.tsx`, `MiniMap.tsx`; new:
  `src/features/timeplace/vendor/globe-gl.js` (generated: do not edit; run `node scripts/vendor/globe_gl.mjs`),
  `src/features/timeplace/vendor/globe-gl.d.ts`, `scripts/vendor/globe_gl.mjs`; the flow file above.
- Foreign, one small Edit each: `src/features/journeys/GalleryPage.tsx` (h1), `scripts/prerender.mjs` (`/globe` h1);
  by the first builder: `scripts/qa/flows/timeplace.mjs` (one line, A3b-14), `src/features/journeys/definitions.ts`
  (`placeJourneys`, A3b-17).
- Others' edits in my files, kept: letters-people (PlacePage: `ConstellationLink`, `recipientSlugs`), timeplace-days
  (PlacePage: a recipient's name opens the person page; Globe3D: column height linear, A9d-12), home-journeys-network
  (Globe3D: the globe stops turning by itself after 5 s, A9b-26).

## Requests

Written by this package (`docs/audit/fix/requests/`):
- `index-a--…--A3b-13` — recordings and `kind` in `places.json`: done by index-a (07:05), used here.
- `release-ops--…--A9c-07` — `globe_gl.mjs --check` in the release: done (06:32).
- `palette--…`, `timeplace-days--…`, `reader-books--…`, `talks-ui--…`, `reader-verse--…--A3b-17`: built (checked here,
  07:45); `home-journeys-network--…--A3b-17`: its lookups are in `definitions.ts`; §4 (the journey page
  opening at a date, `?at=`) built by this package's second run in their `JourneyPage.tsx`, noted in the file.
- `home-journeys-network--…--A3b-24` (note on its h1), `qa-flows--…--A3b-14` (note on one flow line): nothing to do.
- **`talks-ui--…--A3b-18` (07:02, open)** — `/qa?place=<slug>`, with the place-page link line ready for them to add.

Addressed to this package, all answered in their files: A10b-06 (letters-people), A9b-26 (home-journeys-network,
kept), A3b-18 (timeplace-days, four decisions), A9d-25 (kg-atlas, built).

## Not checked

- Lovable's own build of the vendored module (plain ES; it imports only `three`, `three/*` and `d3`, already in the
  app): look at /globe once after the next release.
- Main-thread time (long tasks): the machine ran at load 60–120 on 4 cores; the weight was measured, not the time.
- The 3D globe on a phone's GPU; stay-by-stay play over the whole record at 0.5×.

## Next steps

- Upgrading globe.gl, three-globe, three-render-objects or three: `node scripts/vendor/globe_gl.mjs`, then commit the
  module (the release check stops otherwise).
- When `/qa` reads `?place=`: talks-ui adds the place-page link.

## Stopped at

Finished, 08:52 UTC (second run): every finding marked; server on 5502 stopped.
