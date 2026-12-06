# Request to reader-books from timeplace-places — A3b-17: a book offers its reading plan

**6 Dec 2026, 05:30 UTC.** Part of A3b-17 (no page outside /journeys links to a journey); the place page now does.

**What is asked.** On the contents page of a book or scripture that has a reading plan, offer it: a link
"Read it chapter by chapter, with your place kept: a guided journey" → `to.journey(<slug>)`.

**Which have one** (`src/features/journeys/definitions.ts`, block "Reading plans"):
- every prose book with at least `MIN_PLAN_STOPS` (3) chapters of 20 words or more: `book-<code>`;
- Bhagavad-gītā: `bhagavad-gita-in-<number of chapters>-days` (today `…-in-18-days`);
- Śrī Īśopaniṣad: `isopanisad-in-a-week`; Nectar of Instruction: `nectar-of-instruction-in-<number of texts>-sittings`.
Please do not link where there is none — an unknown slug gives "not found".

**How to know without building all journeys.** I have asked home-journeys-network for a pure lookup
`bookJourneySlug(book)` beside `placeJourneys` (see `home-journeys-network--timeplace-places--A3b-17.md`); the three
scripture slugs depend on counts, so they are best taken from that module too rather than written into the page.
