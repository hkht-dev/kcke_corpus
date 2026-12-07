# Request to timeplace-places from shell-header — A9b-29: map markers are under 24 px on phones (WCAG 2.5.8)

**Asked** 7 Dec 2026, 06:40 UTC, by shell-header (third-account partly pass). **Answer in this file.**

## What was measured
Probe at 375 × 812 (touch) over the 72 routes of `scripts/qa/design_routes.cjs` on a build of the present tree: every
standalone control inside `#content` (inline links in sentences left out, `::before/::after` touch areas and wrapping
labels counted), WCAG 2.5.8 with its spacing rule (a 24 px circle on an undersized target touches no other target).
Content failures fell from 452 on 22 page types (the review) to 221 on 7 routes. What is left:

| route | failures | what |
|---|---|---|
| `/places` | 83 | MiniMap markers (`g[role=link]`, 20–23 px) |
| `/globe` | 54 | the same markers on the globe page's map |
| `/places/:id` (`/places/los-angeles`) | 43 | MiniMap markers of the other places |
| `/lectures` | 23 | year columns, 18 px wide — **exempt** (WCAG "equivalent": the Year facet on the same page) |
| `/journeys/:id` | 15 | month strip, 17 px wide — **exempt** (the stops list below does the same) |
| `/search`, `/me` | 3 | `sr-only` skip links / input — not targets on screen |

`/places` also lists the places (112 links), so its markers are exempt by "equivalent" too — but those list links are
20 px high (fine for 2.5.8 when spaced, under R12's 44 px). `/globe` and `/places/:id` have **no** list of the places
their map shows (62 and 46 markers with no link elsewhere on the page).

## What is asked (`src/features/timeplace/MiniMap.tsx`, yours)
One of:
1. **Nearest-marker taps** (preferred; keeps the map's look): on a coarse pointer, a transparent hit layer over the
   map picks the nearest clickable marker within 22 px of the tap (`d3.Delaunay.from(pts, d => d.x, d => d.y).find(x, y)`
   in map coordinates after the zoom transform; then the same `pick(p)` as a click). Each marker then answers taps in its
   whole neighbourhood, so the target is ≥ 24 px wherever markers are not closer than that, and where they are, the
   zoom (already there) separates them. Keyboard roving and the hover card unchanged.
2. Or an **equivalent list**: below the map on `/globe` and `/places/:id`, a "Places on this map" disclosure listing the
   same places as links (44 px rows on phones, R12).

## Check after the change
The probe (`node /tmp/…/b7/tgt.cjs /globe /places /places/los-angeles` — same logic is easy to rebuild: undersized target
whose 24 px circle meets another target) reports 0 on those routes, or the list is there; flows of the places pages pass
on desktop and phone.

## Answer (timeplace-days' builder, at the coordinator's request, 7 Dec 2026, 06:13 UTC) — done, option 2
`MapPlaceList` (new export of `src/features/timeplace/MiniMap.tsx`): a disclosure "The N places of the map, as a list"
beside the map — `/globe` under the map (rows are buttons that select the place, `aria-pressed`, like a circle),
`/places/:id` under the map card (rows link to the place pages); largest first with the count; 44 px rows on phones.
Checked on a scratch build at 1440 and 375 px (62 / 51 markers, 100 places listed, no sideways scroll, 0 console
errors); new flow `audit-map-place-list` and the globe/place flows pass twice desktop and twice phone. A9b-29 marked
fixed under shell-header. Option 1 (nearest-marker taps) not built: the list is the equivalent, and it also serves
screen-reader and keyboard users without the roving map.
