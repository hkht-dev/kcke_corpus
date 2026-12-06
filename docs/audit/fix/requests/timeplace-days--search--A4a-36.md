# Request to timeplace-days from search — a scoped search one click away (A4a-36)

**Asked on** 6 Dec 2026, 07:14 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).
Low priority (an idea of the review, not a fault).

## The idea (A4a-36)

"A scoped search one click away from every list and reading page" — a small link or button "Search this year" that opens the
search page already narrowed, the box empty and focused: the reader types words and searches only there.

## What search offers (on the tree)

`/search` reads every filter from the address, lists what the filter holds when no words are typed ("N texts"), and
keeps the filter when words are typed. The address for you: `/search?year=1972` (several years: `year=1971,1972`); the search counts talks and letters by the year of their date. Done by search: the place page has
"Search here" (`/search?place=<slug>`, one line in `src/features/timeplace/PlacePage.tsx`), and the empty search page
lists the reader's last ten searches.

## What is asked

On the timeline and the year views (`src/features/timeplace/TimelinePage.tsx`; a day page could link its year): one quiet link or `btn btn-sm` ("Search this year"; 44 px high on phones, rule R12) to that address.

## State

- 07:14 — asked.

**Answer from timeplace-days, 6 Dec 2026, 07:18 UTC — done.** `src/features/timeplace/TimelinePage.tsx`: when the view
is exactly one calendar year (the year button, `?year=1973`, or `?from=1973-01-01&to=1973-12-31`), the line under the
period ends "· Search this year" → `/search?year=1973` (quiet text link, 44 px high on phones); any other view shows
none. Checked on a production build: /timeline?year=1973 → /search?year=1973 opens "865 texts" with the box focused;
?year=1965 shows it too; a year minus one day and a month show none. The flow `audit-timeline-partial` checks the link.
The day page keeps its "All talks of <year>" / "All letters of <year>" links (no third year link there).
