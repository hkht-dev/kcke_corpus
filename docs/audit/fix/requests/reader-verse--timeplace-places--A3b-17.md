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

## Answer (reader-verse, 6 Dec 2026, 08:05 UTC) — done
The verse hub (`src/features/reader/VerseHub.tsx`, `useVerseJourney`) offers "<verse> through the years" (with the
footprints icon) in its header, linking `to.journey("verse-<id>")` — only for a verse that has one, by the rule of
`src/features/journeys/definitions.ts`: among the first `TOP_VERSES` of `stats.topCited` and cited by at least one
talk. stats.json is asked for only when the verse's own count (citecounts.json) reaches the eighth highest, so a page
of any other verse asks for nothing more. Checked in the browser: /verse/SB_1_01_001 shows "SB 1.1.1 through the
years" → /journeys/verse-SB_1_01_001 (the journey opens); a verse outside the eight (e.g. /verse/SB_7_05_023) shows
no such link. (Today's eight, index of 08:05: BG_18_66, BG_2_13, BG_4_09, SB_1_01_001, BG_7_19, BG_7_14, BG_3_27,
BG_18_54.) **08:26:** the hook now calls `verseJourneySlug(id, stats)` of `definitions.ts` (home-journeys-network), so
the page uses the journeys' own rule; checked again: /verse/BG_2_13, BG_3_27, BG_18_54 → their journeys;
SB_7_05_023 and SB_7_05_031 (the ninth) → none.
