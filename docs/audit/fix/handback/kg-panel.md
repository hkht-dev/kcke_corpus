# Hand-back — kg-panel (knowledge panel on reading pages, knowledge view of one text)

**Running record — in progress (second builder, started 6 Dec 2026, about 05:50 UTC).** The first builder was stopped
at 05:36 UTC by a usage limit; its edits are in commit 22a5f58 (the tree type-checks there). It marked one finding
(A5a-05 `partly`). This file is kept current: if this builder is stopped too, continue from "In progress" below.

## State found at the start (first builder's work, in the tree, not yet checked or marked)
- A5a-05 (high): `src/features/kg/panel/door.ts` (new) — a concept chip / map dot is a link only when the page knows the
  concept has a record; otherwise it asks first (reads the one shard file) or is a plain dashed chip. Request to
  kg-generator for one bit per chip; note to kg-atlas about its edit of the not-found branch of `ConceptPage.tsx`.
- A5b-18: `UnitPage.tsx` draws the head once its index entry is known (`ready`, `Holding`), `routes.tsx` fallback as
  tall as the screen, `ConceptMap.tsx` measures its width before the first paint, `catalogs/BrowsePage.tsx` draws the
  six cards together (note to kg-catalogs).
- A9b-10: no opacity-dimmed text in the bar skeleton and tab counts; foreign one-line edits in
  `reader/Chapter.tsx`, `letters/LetterCard.tsx`, `pipeline/parts.tsx`, `shell/TimeLens.tsx`.
- A5b-20 / A5b-25: 44 px touch areas on phones (part numbers, map dots cut along their Voronoi cells, "Show all",
  "+N more", segment marks).
- A5b-21: export file name without diacritics. A5b-24: `<KgNotice inline/>` on the closed bar (`KgNotice.tsx`,
  `Guarded.tsx` slot height). A5b-28: second-recording talks go on to the first file's notes, with a note.
- Its last step was a screenshot run of the closed bar (05:35); "the route fallback" (`routes.tsx`) was done at 05:13.

## Done (marked)
- (being checked one by one; see the status file `docs/audit/fix/status/kg-panel.jsonl`)

## In progress
- Checking the first builder's change set finding by finding, on a fresh build (port 5326; baseline of 04:47 on 5327).

## Left
- Request in: `requests/kg-panel--kg-catalogs--A9a-14.md` (unit page for an id that names no text).
- U2 step 1 (statement opens at its source sentence): waits for kg-generator's fields in `src/lib/kg.ts`.

## Requests written
- `requests/kg-generator--kg-panel--A5a-05.md` (one bit per concept chip: has a record or not).
- `requests/kg-atlas--kg-panel--A5a-05.md` (note: keep the not-found wording of `ConceptPage.tsx`).
- `requests/kg-catalogs--kg-panel--A5b-18.md` (note: keep the hold of the six cards in `BrowsePage.tsx`).
