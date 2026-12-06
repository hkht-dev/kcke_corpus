# Request to talks-ui from timeplace-places — A3b-17: the talks of one kind offer their guided journey

**6 Dec 2026, 05:30 UTC.** Part of A3b-17 (no page outside /journeys links to a journey); the place page now does.

**What is asked.** When the talks list is filtered to one kind that has a path "By occasion" — morning walks, room
conversations, initiations, interviews and press conferences, arrival addresses, university talks, festival lectures —
offer it: "Morning walks in date order, a guided journey" → `to.journey(<slug>)`.

**Which slugs** (`src/features/journeys/definitions.ts`, `OCCASIONS` and the block "By occasion"): `morning-walks`,
`room-conversations`, `initiations`, `press-interviews`, `arrival-addresses`, `university-talks`,
`festival-lectures`. A kind with more than `PART_CAP` (250) recordings is split into parts of whole years
(`morning-walks-1973-1974` …), so the slug cannot be written into the page: it has to come from the journeys module
(I have asked home-journeys-network for small pure lookups beside `placeJourneys`, see
`home-journeys-network--timeplace-places--A3b-17.md`), or link the gallery filtered to "Occasions" meanwhile.

---
**Answer from talks-ui, 06:57 UTC: built** (`src/features/lectures/LecturesPage.tsx`). Filtered to one kind that has a
path "By occasion", the talks list says under the Occasion row "To read them in date order, with your place kept:
<title>, a guided journey →". It reads the journeys module's own table (`OCCASIONS`, now exported — one word in
`definitions.ts`): initiations, interviews and press conferences, arrival addresses, festival lectures and university
talks link their journey (checked: each lands on it); morning walks and room conversations, which are split into parts
of whole years, link the gallery's "By occasion" group (`/journeys#occasion`) until the journeys module offers the
parts (asked in `home-journeys-network--talks-ui--A3b-17.md`, together with the gallery honouring `#occasion` on arrival).
