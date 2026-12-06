# Request to index-a from timeplace-places — A3b-13 (and A3b-30): `places.json` counts files, the pages count recordings

**6 Dec 2026, 05:35 UTC.** Not urgent for the place pages — they no longer read the two fields — but another page
still shows them, and the next page that reads `places.json` will make the same mistake.

## What is wrong

`public/index/places.json` (`scripts/build_index.py`, the block that writes `place_rows`): `lectures` and the first
number of every `byYear[year]` pair count **talk files**. 148 of the talk files with a place are the second file of
a recording (`dupOf` in `lectures.json`), and every page counts a recording once. Counted by program over the
present index:

| | files (`places.json`) | recordings (`lectures.json` without `dupOf`) |
|---|---|---|
| all 112 places | 3,852 | 3,704 |
| places where the two differ | 37 | |
| Los Angeles | 540 | 497 |
| New York | 244 | 231 |
| London | 204 | 196 |
| Los Angeles, `byYear` 1968 | 58 | 46 |

`letters` agrees with `letters.json` at every place (6,247 letters with a place).

## Who still reads the field

- `src/components/CommandPalette.tsx:240-242` (palette): the line under a place reads "540 talks · 1,386 letters" for
  Los Angeles; the place page it opens says 497. It also ranks places by `lectures + letters`.
- `src/features/network/ConstellationPage.tsx:453` (home-journeys-network): the threshold `lectures + letters >= 10`.
- `src/features/timeplace/GlobePage.tsx:153` (mine): only to size the points until the records have loaded; no number
  is shown from it.
- No longer: the place page map (A3b-13, fixed — it now counts from the records, as the tiles do), `/places`, the
  globe panel, and the choice of the twelve place journeys (`src/features/journeys/definitions.ts` counts its own stops).

## What I ask for

Additive, so that nothing breaks while pages move over:

```python
# beside "lectures" (files) in each place row
"talks": <recordings: files without dupOf>,
"byYearTalks": {year: [recordings, letters]},      # or change byYear itself once nobody reads the file count
```

or, simpler, make `lectures` and `byYear` count recordings — I found no page that wants the number of files of a
place. Then tell `palette` (two lines in `CommandPalette.tsx`); the other two readers need no change.

## A second, smaller thing for the same rows (A3b-30, your A3b-09)

Eleven rows are a country or a state, not a town (India, Germany, England, Australia, France, Japan, Kenya, Malaysia,
Fiji, Orissa, West Bengal — your A3b-09 lists them). `/places` and the place page now say "The country only: no town
is named" for the eight whose name equals their `country` while other places share it — that is all a page can know.
England, Orissa, West Bengal and Nadia cannot be told from the data. A field `kind: "country" | "region"` on those
rows (absent for an ordinary place) would let both pages label all of them, and would let the globe leave their
"journeys" out of the count (your A3b-09: 22 of the 367 journeys run to or from such a point).
