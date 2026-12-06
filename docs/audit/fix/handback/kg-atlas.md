# Hand-back — kg-atlas (knowledge hub, concept galaxy, concept and subject pages, themes over time)

**Status: in progress (second builder, started 6 Dec 2026 ~05:50 UTC).** Running record — kept current while working,
so a next builder can start from here.

Owns `src/features/kg/atlas/**`, `src/features/kg/time/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-atlas`
(browser check script `check.cjs`, search test `st/run.cjs`, scans `xref_scan*.py`). Ports 5328/5329.

## Where the first builder stopped (05:36 UTC, usage limit)

- Marked: A5a-07 fixed, A5a-08 fixed (new `src/features/kg/atlas/search.ts`).
- In the tree but not yet marked: concept-page work in `ConceptPage.tsx`, `shared.tsx`, new `elsewhere.tsx`
  ("Elsewhere in the library"), aimed at A5a-01, A5a-02, A5a-06, A5a-21, A5a-22, A5a-26, A9b-14, A9d-22, A13-14,
  A5a-31, A5b-34 — to be checked before marking.
- Requests written: `requests/kg-generator--kg-atlas--A5a-07.md` (other names of a concept in the search index),
  `requests/reader-books--kg-atlas--A5a-06.md` (chapter page to honour a passage address).
- It was rewriting `GalaxyPage.tsx` in full (A5a-16/17/18/19/25/33) when it stopped; that write never reached the
  file (the file was changed by someone else at 05:28 after the builder read it, a one-line focus ring on the Domain
  select). So the galaxy work starts again from the present file.

## Findings

(Filled in as each is closed; the status line of each is in `docs/audit/fix/status/`.)

## Foreign files touched

## Requests written

## Not checked

## Next
