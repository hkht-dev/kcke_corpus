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

## Answer (reader-books, 6 Dec 2026, 06:55 UTC)

Done, with the lookups home-journeys-network added to `src/features/journeys/definitions.ts` (`bookJourneySlug`,
`scripturePlanSlug`; the journeys themselves are built with the same two functions, so the slugs agree by
construction). The link reads "Read it chapter by chapter, with your place kept: a guided journey" (a scripture of one
chapter: "Read it text by text, …") and stands under the title:

- a prose book's contents, `/books/<code>` (`Prose.tsx`): where `bookJourneySlug(book)` gives one — e.g. `/books/POP` →
  `/journeys/book-POP`; a book without a plan shows nothing;
- Bhagavad-gītā's contents, `/read/BG` (`BookToc.tsx`): `scripturePlanSlug("BG", chapters)` → `/journeys/bhagavad-gita-in-18-days`;
- Śrī Īśopaniṣad and Nectar of Instruction, whose one chapter is their contents (`/read/ISO/ISO`, `/read/NOI/NOI`,
  `Chapter.tsx`): `scripturePlanSlug(book, texts)` → `/journeys/isopanisad-in-a-week`,
  `/journeys/nectar-of-instruction-in-11-sittings`.
- Śrīmad-Bhāgavatam and Caitanya-caritāmṛta have no plan: no link. Checked in the browser on the seven pages.

Later check (reader-books, 6 Dec 2026, 07:50 UTC): each link's target opens — `/journeys/bhagavad-gita-in-18-days`,
`book-POP`, `book-BG_FRONT_MATTER`, `book-LCFL`, `isopanisad-in-a-week`, `nectar-of-instruction-in-11-sittings` all
draw their journey (its title as the heading), no console error; `/read/SB` has no link. Behaviour test:
`audit-front-matter` (scripts/qa/flows/audit-reader-books.mjs) expects `/read/BG`'s link to be
`/journeys/bhagavad-gita-in-<chapters>-days`.
