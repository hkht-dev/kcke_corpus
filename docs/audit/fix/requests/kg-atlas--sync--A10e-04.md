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
