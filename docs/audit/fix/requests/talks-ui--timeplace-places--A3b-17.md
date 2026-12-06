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
