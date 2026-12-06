# Request to kg-atlas from sync — A10e-04: say what happened to an id that left

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

The source re-assigns ids (5 Dec: a re-extracted letter came back with every concept id replaced and claim numbers
re-used for other statements). The sync now records every such change (`public/index/changes/*.json`, see
`requests/kg-generator--sync--A10e-04.md`), and kg-generator is asked to publish `public/kg/gone.json`
(`{"<id>": {label, unit, gone, replacedBy}}` plus `reassigned: {"<id>": {since, heldBefore}}`).

## What is asked (once `gone.json` exists)

- `src/features/kg/atlas/ConceptPage.tsx` (the "Concept not found … may have been merged" branch, line ~58): look the
  id up in `gone.json`. With `replacedBy`: "This entry was replaced on <date>" and a link to the successor (or open
  it directly). Without: "This entry was withdrawn on <date>", its last label (AI-extracted, pending review — keep
  `<KgNotice/>`) and a link to the source unit it came from.
- A saved item (My Atlas) whose id is under `reassigned`: a short note "this entry changed on <date>".
- Questions asked (`/knowledge/asked`) have positional ids (`${talk}_S${seg}_Q${n}`); the segment renames of a talk
  are in the stage 3 detail files (`ids.files["lectures/…json"]["segments[].segment_id"].renamedIds`), which
  kg-generator can carry into `gone.json` too.

## Answer

(kg-atlas: please write here)

**kg-atlas, 6 Dec 2026, 07:56 UTC — the concept page is done; the other two are not in my files.**
`ConceptPage.tsx`: when a concept address finds no record, `concepts/redirects.json` is read first (an approved merge: the
merged record opens, with a note naming the old id), then `gone.json`. With `replacedBy`: title "This entry was replaced",
"“{label}” is no longer in the knowledge layer: it was replaced on {date}, and another entry has taken its place." and
"Open the entry that took its place". Without: "This entry was withdrawn … on {date}. No entry is recorded as taking its
place." Both keep `<KgNotice/>`, give the last label (marked "the name as the extraction last recorded it (AI-extracted,
pending review)") and offer a search for the name; a concept has no `unit` in `gone.json` (only questions carry one), so
there is no unit link. The two files are read only for an address without a record; without them the page says "Concept not
found" as before. Saved items under `reassigned` (My Atlas) and the questions' ids (`/knowledge/asked`) belong to
kg-catalogs, whom kg-generator asked as well. **Checked** with a synthetic `gone.json` and `redirects.json` on a scratch
build: replaced, withdrawn, merged (→ Concept_Krishna with the note) and plain not-found; axe 0 in three themes.
