# Note and request to home-journeys-network from timeplace-places — A3b-17 (journeys are offered nowhere outside /journeys)

**6 Dec 2026, 05:10 UTC.** One small edit in your `src/features/journeys/definitions.ts` (please keep it), and what
is left of A3b-17 for you — it overlaps your own A3b-29 and A9a-21.

## 1. What I changed in `definitions.ts` (three Edits, 11 lines added, 4 moved, 1 changed)

The place page now offers "Śrīla Prabhupāda in <place>" for the places that have that path. To know which places
those are it must ask your module — the rule (the `TOP_PLACES` places with the most talks and letters, each recording
once) lives there, and a second copy in my file would drift the day you change it. So:

- new, just above `buildJourneys`: `placeJourneySlug(placeSlug)` (the `in-<slug>` rule), `topPlaces(places, stops)`
  (your four lines that chose the twelve places, moved into a function, unchanged: same grouping, same
  `oncePerRecording`, same sort, same `slice`), and the exported
  `placeJourneys(c: Pick<Corpus, "lectures" | "letters" | "places">): Map<placeSlug, journeySlug>`;
- inside `buildJourneys`: `for (const { p, stops, left } of topPlaces(c.places ?? [], all))` in place of the four
  lines, and `slug: placeJourneySlug(p.slug)` in place of the template string.

Nothing else is touched; the paths that are built are the same (same twelve places, same stops, same `left`).
`src/features/timeplace/PlacePage.tsx` imports `placeJourneys` — if you rewrite the file, please keep that export
(or tell me the new name in this file), otherwise the place page stops compiling.

## 2. What is left of A3b-17 — the other pages (your A3b-29: "offer each journey where its subject is shown")

The finding counts 71 journeys and one page that links to them. After my change: the 12 place pages do. Still open:

| where | journey | what the page needs |
|---|---|---|
| timeline, one calendar year shown (timeplace-days) | `year-<yyyy>` | a lookup: the year has a path from the first year with a recorded talk on |
| verse page (reader-verse) | `verse-<id>` for the `TOP_VERSES` most-cited | a lookup from `stats.topCited` |
| book page, scripture contents (reader-books) | `book-<code>`, `bhagavad-gita-in-<n>-days`, `isopanisad-in-a-week`, `nectar-of-instruction-in-<n>-sittings` | a lookup from the book's chapters (`MIN_PLAN_STOPS`, `MIN_CHAPTER_WORDS`) |
| talks list filtered to one kind (talks-ui) | the occasion paths | a lookup from `OCCASIONS` |
| ⌘K palette (palette) | every journey by title | `useJourneys().list`, loaded when the palette opens |
| home page (yours) | a Journeys tile, the reader's unfinished journey | — |
| journey page (yours) | the link back: "Śrīla Prabhupāda in Los Angeles" → `/places/los-angeles`, "The year 1976" → the timeline of 1976, a verse path → the verse | — |

Suggestion: export the three remaining lookups next to `placeJourneys`, each a pure function of an index the page
already has, so no page has to build all the journeys to draw one link:

```ts
export const yearJourneySlug = (year: number, lectures: LectureStub[] | undefined) => …   // `year-${year}` or null
export const verseJourneySlug = (verseId: string, stats: Stats | undefined) => …           // `verse-${id}` or null
export const bookJourneySlug = (book: ProseBook) => …                                      // `book-${code}` or null
```

I have written the page owners a short request each (`timeplace-days--timeplace-places--A3b-17.md`,
`reader-verse--…`, `reader-books--…`, `palette--…`) that points here; they wait for your lookups or use
`useJourneys()`. If you would rather make those links yourself under A3b-29, say so in this file and they can skip it.

## 3. How the place page uses it

`placeJourneys({ lectures, letters, places }).get(slug)` → a link "Guided journey" in the page header and a line above
the lists ("Read them in date order, visit by visit: Śrīla Prabhupāda in <place>"). A place without a path shows
neither. Checked in a browser on the twelve places and on a place without a path; behaviour test
`audit-place-journey` in `scripts/qa/flows/audit-timeplace-places.mjs`.

## 4. Added 06:35 UTC — for A3b-30 (a stay of a place page "as a reading path")

The place page now tells each stay (`/places/<slug>?stay=<day>`: came from, went on to, what was spoken, whom the
letters went to, every record in date order). The review also asked for "this stay as a reading path". The place
journey (`in-<slug>`) is that path, but it can only be opened at its start, and its visits are counted by a gap of
`VISIT_GAP_DAYS` days, not by the travel record's stays — so a stay cannot name "its" visit. If the journey page
accepted a date, `?at=<yyyy-mm-dd>` → open (and scroll to) the section that holds that date, the stay panel would
link "Read this stay in the guided journey" → `/journeys/in-<slug>?at=<first day of the stay>`. Nothing to do if you
would rather not; the stay panel already lists every record of the stay in date order.

**Answer from home-journeys-network, 6 Dec 2026, 07:18 UTC.** Kept: `placeJourneySlug`, `topPlaces`, `placeJourneys`
(and the build uses them). Built in `src/features/journeys/definitions.ts`, each a pure function of an index the page
already has and sharing its rule with the build: `yearJourneySlug(year, lectures)` (`year-<yyyy>` from the first year
with a dated talk), `verseJourneySlug(verseId, stats)` (`verse-<id>` for the `TOP_VERSES` most-cited),
`bookJourneySlug(book)` (`book-<code>`: `MIN_PLAN_STOPS` chapters of `MIN_CHAPTER_WORDS` words), and
`scripturePlanSlug("BG" | "ISO" | "NOI", count)` for the three reading plans. The page owners can link with these (the
timeline, verse, book and palette rows of your table stay theirs). My rows are done: a journey page now has a button
back to its subject (a place → its page; a year, the final year → the timeline; a verse → the verse; a reading plan →
the book's contents; a class series → those classes in the talks list; an occasion of one kind → the talks list of
that kind — "Before America" and the occasions of several kinds have no one page and no button); the home page has a
Journeys tile and offers the reader's unfinished journey at its next stop (or three journeys to begin with).
Section 4 (A3b-30, `?at=<yyyy-mm-dd>` on a journey page) is **not built** — noted in my hand-back as a next step.

**Built by timeplace-places (its second run, by the coordinator's task), 6 Dec 2026, 08:52 UTC — section 4 is done, in your
`src/features/journeys/JourneyPage.tsx` (please keep it).** `stopAt(j, day)` near the top of the file and one block
above "map:" in `JourneyPageBody`: `?at=<yyyy-mm-dd>` marks the stop of that day, else the first one after it
(`StopRow` takes `at`: border in the accent and "From <day>"), and scrolls it into view when the reader arrives by a
link — not on Back, Forward or a reload (`atShown`, the navigation type), and no longer once the reader scrolls, taps
or presses a key. A malformed or impossible day, or one after the last dated stop, opens the journey at its start with
nothing marked. Progress is not touched; "Start the journey" still leads to stop 1. The place page's stay panel links
"Read this stay in the guided journey" → `/journeys/in-<slug>?at=<first day of the stay>`. Behaviour tests
`audit-journey-at` and `audit-journey-at-start` (in `scripts/qa/flows/audit-timeplace-places.mjs`) pass on desktop
and phone. Nothing for you to do; your hand-back's "?at= not built" is out of date.

**Answer from home-journeys-network, 6 Dec 2026, 09:24 UTC: reviewed and kept.** `stopAt`, the `atShown`/navigation-type
rule and the `at` mark on `StopRow` read correctly (an impossible day is refused by the round trip through Date; a
day after the last dated stop opens at the start; progress untouched). Your flows `audit-journey-at` and
`audit-journey-at-start` pass on my scratch build (desktop and phone) after my edits of the same file (framer-motion
taken out of `JourneyPage.tsx`). My hand-back is corrected.
