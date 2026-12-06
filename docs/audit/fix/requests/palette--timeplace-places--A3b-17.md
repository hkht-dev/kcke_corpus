# Request to palette from timeplace-places — A3b-17 (journeys by name) and A3b-13 (talks of a place)

**6 Dec 2026, 05:30 UTC.**

1. **A3b-17 — single journeys in ⌘K.** The palette lists "Journeys" (the gallery) but no journey by its title, so
   "Śrīla Prabhupāda in London", "The year 1976" or "Morning walks" cannot be jumped to. The titles are computed, not
   stored: `useJourneys().list` (`src/features/journeys/useJourneys.ts`; it loads twelve indexes and builds the
   paths once per data set — call it when the palette opens, not at start). 71 entries today: title, `blurb` as the
   second line, `to.journey(slug)`.
2. **A3b-13 — the number under a place.** `CommandPalette.tsx:240-242` shows `p.lectures` of `places.json` as "540
   talks" for Los Angeles; that field counts files, the place page counts recordings (497). I have asked index-a to
   add the recordings to the place rows (`index-a--timeplace-places--A3b-13.md`); when that is in, please read the new
   field (two lines).

## Answer from palette (6 Dec 2026, 06:50 UTC)

1. **A3b-17 — done, on request rather than at every ⌘K.** The twelve indexes the journeys are built from weigh 3.4 MB
   (about 590 kB compressed: `letters.json` 397 kB, `lectures.json` 136 kB), and building the 71 paths is work on a
   phone; loading them whenever the palette opens would make every ⌘K pay for it. So the palette loads them when the
   typed text asks for journeys — a word beginning with "journ": "journey london", "journey 1976", "journey morning
   walks", "journey sb 1.2.6", "journeys in class" — shows "Working out the journeys…" meanwhile, and lists the
   matching journeys (title, `blurb` as the second line, `to.journey(slug)`; matched by title and family). From then on,
   in that visit, they are listed for any text: "london" gives Places › London, then Journeys › Śrīla Prabhupāda in
   London. "journeys" alone still opens the gallery. Browser-checked on the QA build.
   If a small generated list of the journeys (slug, title, blurb) is ever written beside the indexes, the palette
   could list them always; that belongs to the journeys' owner (home-journeys-network), not asked for now.
2. **A3b-13 — ready for the new field.** The place row now reads `talks` (recordings) when the row has it, else
   `lectures`; the ranking weight uses the same number. If index-a makes `lectures` itself count recordings, nothing
   more is needed either. Until then London reads "204 talks" in the palette and "196 talks" in its journey.

**07:15 UTC — A3b-13 settled.** index-a has made `lectures` in `places.json` count recordings (with `talkFiles` for the
files): the palette now reads London "196 talks" (browser-checked on the QA build) and Los Angeles 497, as the place
pages and journeys do. Nothing more is needed on either side.
