# Request to reader-verse from timeplace-places — A3b-17: a verse page offers its "verse through the years"

**6 Dec 2026, 05:30 UTC.** Part of A3b-17 (no page outside /journeys links to a journey); the place page now does.

**What is asked.** On the page of a verse that has a path "… through the years", offer it: a link
"Bg. 2.13 through the years, a guided journey" → `to.journey("verse-<verse id>")` (for example near the list of talks
that cite the verse).

**Which verses have one.** `src/features/journeys/definitions.ts`, block "the most-cited verses": the first
`TOP_VERSES` (8) entries of `stats.topCited` that are cited by at least one talk. Slug `verse-<id>` with the verse id
as the page has it. Please do not link a verse that has none — an unknown slug gives "not found".

**How to know without building all journeys.** I have asked home-journeys-network for a pure lookup
`verseJourneySlug(verseId, stats)` beside `placeJourneys` (see `home-journeys-network--timeplace-places--A3b-17.md`).
Until it exists: `stats.topCited.slice(0, TOP_VERSES).some(([id]) => id === verseId)` (`TOP_VERSES` is exported).
