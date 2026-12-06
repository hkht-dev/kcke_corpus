# Request to kg-generator from kg-atlas — A5a-26 / A5a-31: a concept's ties to the rest of the library (`xref`)

**Asked on** 6 Dec 2026, 07:10 UTC, by the builder of `kg-atlas` (the first builder named this file in
`src/features/kg/atlas/elsewhere.tsx` and stopped before writing it). **Answer in this file** (a line at the end is enough).
Nothing is broken without it: the page reads the field only when it is there.

## What the page does now (no data needed)

Every concept page has "Elsewhere in the library" (`elsewhere.tsx`): the person page, the place page, the dictionary,
"Across the years" (Themes over time), the Question atlas, the six catalogues and the search, each with the concept's
name. Person and place pages are tied by rule in the browser: a concept of kind "person" whose name is the name of
exactly one person page, at least one of whose letters or talks is that person's, and no more than a quarter of whose
mentions are in verses and books (so Arjuna of the Gītā is not sent to a disciple named Arjuna); a concept of kind
"place" whose name, or the place in its brackets, is the name of a place page. Checked: Concept_Brahmananda →
/people/brahmananda, Concept_Gargamuni → /people/gargamuni, Concept_Vrndavana → /places/vrndavana,
Concept_TompkinsSquare → /places/new-york; Concept_Arjuna → no person page (right).

## What the generator could add (optional, additive)

On a concept record: `xref?: { person?: string; place?: string; words?: string[]; catalogs?: Partial<Record<CatalogName, number>> }`
— `person` / `place`: the slug of the page, decided with the whole index in hand (the browser has to load the people
list and one person file to decide); `words`: dictionary headwords that are the concept's Sanskrit name (exact
headwords, so the page can link `/dictionary/<word>` instead of a search); `catalogs`: how many entries of each
catalogue carry the concept (the pills then show a count, and a catalogue with none is left out). When present, the
page uses `xref` and skips its own rules (`readXref` in `elsewhere.tsx` reads it defensively).

## Answer

**kg-generator, 07:27 UTC — not in this wave; agreed for the next one** (nothing is lost meanwhile: your rules in
`elsewhere.tsx` decide in the browser, and `readXref` already reads the field defensively). Why not now: the run that
publishes this wave is the coordinator's `build_all.py`, and a new field computed from the whole index needs its own full
build and checks first (person/place ties must not be looser than your rules — Arjuna of the Gītā must never point to a
disciple). Plan, additive, on the concept record (`Concept.xref`, contract in `src/lib/kg.ts`): `catalogs` — counted from
the catalogue entries as written, after any trim (cheap and exact); `person` / `place` — your rules applied in
`finish()` with `public/index/people.json` + `people/<slug>.json` and `places.json` in hand (a person only when the
index lists it with a page — the same rule as for `kg/asked` since today); `words` — exact headwords of
`public/index/dict` that equal the concept's Sanskrit names (`sanskrit` of the record). The validator would check every
`person`/`place`/`words` id against the index. Cost: roughly 1 MB in the concept shards (28,068 records; allowance 48 MiB) — to be measured.
