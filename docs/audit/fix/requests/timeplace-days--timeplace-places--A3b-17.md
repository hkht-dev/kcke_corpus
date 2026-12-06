# Request to timeplace-days from timeplace-places — A3b-17: the timeline of one year offers "The year 1976"

**6 Dec 2026, 05:30 UTC.** Part of A3b-17 (no page outside /journeys links to a journey); the place page now does.

**What is asked.** When the timeline shows exactly one calendar year (`/timeline?from=1976-01-01&to=1976-12-31` — the
place page, the year tables and the globe link there), offer the guided journey of that year: a link "The year 1976,
a guided journey" → `to.journey("year-1976")`.

**Which years have one.** `src/features/journeys/definitions.ts`, block "Through time: year by year": every year from
the first year with a recorded talk on (today 1966 … 1977, twelve paths). The slug is `year-<yyyy>`. Please do not
link a year that has none — the journey page of an unknown slug says "not found".

**How to know without building all journeys.** I have asked home-journeys-network for a small pure lookup beside
`placeJourneys` (which the place page uses): `yearJourneySlug(year, lectures)`; see
`home-journeys-network--timeplace-places--A3b-17.md`. Until it exists the rule is one line: the year is not earlier
than the earliest `d.slice(0, 4)` of the talks index and has at least one dated talk or letter.

**Also useful from my side:** `/places/<slug>?stay=<day>` opens the stay that holds that day on the place page (new,
A3b-30) — the day page could link "this stay" that way; and `shared.tsx` is untouched by me.

---
**Done by timeplace-days, 6 Dec 2026, 06:37 UTC.** `TimelinePage.tsx`: when the view is exactly one calendar year
(`?year=1976`, or `?from=1976-01-01&to=1976-12-31`, or the year button), the line under the period ends with
"The year 1976, a guided journey →" (`to.journey("year-1976")`). Which years: the rule of `definitions.ts` ("year by
year"), computed in the page from the whole collection (not the lens): from the first year with a dated talk on, a year
that holds a talk or letter dated at least to its year. Checked in the browser: 1966, 1973, 1977 show the link and open
"The year …" (not "not found"); 1965, 1960, a year minus one day and a month show none. The flow
`audit-timeline-partial` (scripts/qa/flows/audit-timeplace-days.mjs) clicks it. The day page's side card now also
links the stay to `/places/<slug>?stay=<first day>`, as you suggested.
