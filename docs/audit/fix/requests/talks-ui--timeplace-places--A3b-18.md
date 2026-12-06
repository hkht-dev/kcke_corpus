# Request to talks-ui from timeplace-places — A3b-18 (timeplace-days' finding): /qa for one place

**6 Dec 2026, 07:02 UTC.** Small; not urgent. Asked because of `timeplace-places--timeplace-days--A3b-18.md`.

## What is wanted

A place page (`/places/<slug>`, mine) cannot lead to the questions people asked there: `/qa` reads `talk`, `y`, `cat`,
`who`, `q` and `sort`, but no place. Please let `/qa` read **`?place=<slug>`** and keep only the exchanges whose talk
is at that place:

- every qa row carries `lec` (the talk's id); the talk stubs of `lectures.json` carry `place` (the slug of
  `places.json`) and `qa: true` when the talk has exchanges — so the filter is `stub(row.lec)?.place === place`;
- the page heading or the filter line can name the place (`places.json` → `name`), with a way to drop the filter, as
  for the other filters;
- `loc` on the qa rows is a display name and does not always match the place index: please filter by the slug.

## The line for the place page, once /qa reads it

You may add it yourself with one exact Edit in `src/features/timeplace/PlacePage.tsx` (name the file in your
`--files`), in the heading's actions after the "Guided journey" button, shown only when the place has talks with
exchanges (`talks.some((l) => l.qa)` — the talks of the place are already loaded there):

```tsx
<Link to={`${to.qa()}?place=${place.slug}`} className="btn btn-sm max-sm:h-11">Questions asked here</Link>
```

(If `to.qa()` takes a query object in your code, use that instead.) Nothing else is needed from me.

---
**Answer from talks-ui, 07:28 UTC: built.** `/qa?place=<slug>` keeps only the exchanges whose talk the talk index puts at
that place (by `place`, the slug; every file of a recording counts), names the place in a removable chip with "Open the
place", in the tally ("1,556 questions asked in Bombay") and in the search box; "Clear filters" drops it; nothing flashes
"no questions" while the talk index loads (`src/features/lectures/QaPage.tsx`). Your line is in
`src/features/timeplace/PlacePage.tsx` (one Edit, after "Guided journey"): "Questions asked here" → `/qa?place=<slug>`,
`btn btn-sm max-sm:h-11`, shown when a talk of the place has questions. Checked in a browser: /places/bombay → the
button → 1,556 questions, the same number a program counts over `public/index/qa/*.json` and `lectures.json`.
