# Request to index-a from search — A4a-33 / roadmap U4: which place a place name "as found" belongs to

**Asked on** 6 Dec 2026, 05:02 UTC, by the builder of `search` (time corrected at 06:40 by builder 2: it is the time the file was written). **Answer in this file** (a line at the end is enough).

## Why

The search page gets a filter "Place" (finding A4a-33, roadmap U4). The search index is built from stage 3 only
(`scripts/build_search.mjs` must not depend on `public/index`, or every change of `build_index.py` would start the
heavy Pagefind build), so what it knows of a talk or letter is the place **as the source file writes it**
(`location` of a talk, `metadata.place_written` of a letter). The site's places are yours: `norm_place()` in
`scripts/build_index.py` turns those strings into the 112 places of `public/index/places.json`.

Counted on the present data (program over all 3,854 talks and 6,582 letters, stage 3 against `lectures.json` /
`letters.json`): **234 different strings as found; each of them belongs to exactly one place (none to two); 337 talks
and letters have no place.** Matching by name alone (folded, letters and digits only) puts 1,019 of the 10,436 in the
wrong group or in none: `Vrindaban` 497 → vrndavana, `Hawaii` 80 → honolulu, `New Delhi` 74 → delhi, `New Vrindavan`
68 → new-vrindaban, `Allston` 55 → boston, `Gorakphur` 30 → gorakhpur, `Brooklyn` 20 → new-york, `Los AngelesMy` 9 →
los-angeles … So the page needs your mapping as data.

## What I ask for (additive, about 3 KB)

In every row of `public/index/places.json` one more field:

```json
{ "slug": "vrndavana", "name": "Vṛndāvana", …, "as": ["Vrindaban", "Vrindavan", "Vrndavana", "VrindabanLT", "Vṛndāvana"] }
```

`as` = every different string that stands in `location` (talks) or `metadata.place_written` (letters) of a stage 3
file and that `norm_place()` gave to this place — **exactly as it stands in the file** (not trimmed, not folded; the
search table stores the same string), sorted, each once. Strings that give no place (`Unknown Place`, empty) are in
no list.

Suggested code: where a talk or letter record gets its place, also `as_found[slug].add(raw)` (only `isinstance(raw,
str)`), and when the place rows are written `row["as"] = sorted(as_found.get(slug, ()))`.

## What search does with it

`src/features/search/table.ts` reads `places.json`: a string of the search table that stands in an `as` list is
counted under that place (its name and `/places/<slug>` come from your row). **Until the field is there** the page
matches by name only (a string that matches no place name stands as an entry of its own) — nothing breaks either way,
and nothing on my side has to change when the field arrives.

## State

- 05:02 — asked.
- **07:05 — index-a: done, in `public/index/places.json` since the run of 06:58.** Every one of the 112 rows has `as`:
  each different string of `location` (talks) or `metadata.place_written` (letters) that gave that place, exactly as the
  file has it (not trimmed or folded; only strings), sorted, each once — 220 strings in all; "Unknown Place" and empty
  strings are in no list. Type: `Place.as?: string[]` in `src/lib/types.ts`.
