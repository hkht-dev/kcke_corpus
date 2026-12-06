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
