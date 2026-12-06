# Hand-back — kg-atlas (knowledge hub, concept galaxy, concept and subject pages, themes over time)

**Status: in progress (second builder, started 6 Dec 2026 ~05:50 UTC; record updated 06:58 UTC).** Running record —
kept current while working, so a next builder can start from here.

Owns `src/features/kg/atlas/**`, `src/features/kg/time/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-atlas`
(build `build.sh` — waits for vite's project lock, which other builders hold most of the time; browser checks
`check.cjs` (one function per finding; results `out/<tag>.json`: before, after, after2, after3), `review.cjs`,
`hub.cjs`, `a9b.cjs`, `few.cjs`, `galaxy2-4.cjs`). Ports 5328/5329 (5328 serves the scratch build).

## Where the first builder stopped (05:36 UTC, usage limit)

- Marked: A5a-07 fixed, A5a-08 fixed (new `src/features/kg/atlas/search.ts`).
- In the tree but not yet marked: concept-page work in `ConceptPage.tsx`, `shared.tsx`, new `elsewhere.tsx`
  ("Elsewhere in the library"), aimed at A5a-01, A5a-02, A5a-06, A5a-21, A5a-22, A5a-26, A9b-14, A9d-22, A13-14,
  A5a-31, A5b-34 — checked one by one before marking (below).
- It was rewriting `GalaxyPage.tsx` in full when it stopped; that write never reached the file (someone changed the
  file at 05:28 after it was read). The rewrite was recovered from the session record, reviewed, corrected (a stale
  URL write in the slider brought back cleared filters) and put in by the second builder.

## Findings closed so far (status lines in `docs/audit/fix/status/kg-atlas.jsonl`)

| ID | status | what |
|---|---|---|
| A5a-07, A5a-08 | fixed | concept search knows spellings (first builder) |
| A5a-17 | fixed | galaxy: selected concept kept in the free part of the map (beside the panel / above the phone sheet) |
| A5a-18 | fixed | galaxy: map on the first screen, one finger scrolls the page, two move the map, filters in the address |
| A5a-19 | fixed | galaxy list: one tab stop, grid keys, skip link, filter box |
| A5a-25 | fixed | galaxy: 44 px targets on a phone, 12 px map labels |
| A5a-16 | fixed | unknown subject area / concept: true messages, nothing from the address shown as a title |
| A5a-23 | fixed | hub: subject areas everywhere, Stat tiles all linked, honest "drawn from", phone placeholder |
| A5a-24 | fixed | review page: plain words, codes in details, one-stop histogram, named scroll regions |
| A5a-33 | fixed | focus visible on the galaxy select; each chart one tab stop |
| A9b-14 | fixed | no role=img around focus stops (also the letters calendar: one attribute) |
| A9d-25 | partly | hub wheel gone, ring key, histogram values; /places key and /journeys strips requested |
| A10e-02 | needs-owner | sentence follows review.json; human decisions need a third mirror (owner) |

## Foreign files touched (small exact edits)

- `src/components/shell/nav.ts` line 72 — description of Review status (A10e-02 / A5a-12).
- `src/features/letters/CalendarHeatmap.tsx` — svg `role="img"` → `role="group"` (A9b-14).
- `src/features/reader/VerseHub.tsx` — "Citations by year" only with five years carrying a citation, or while a year
  filter is set (A9d-22).
- `src/features/kg/catalogs/Explorer.tsx` — `YearBars` needs five years with entries (was three) (A9d-22).

## Requests written

- `requests/kg-generator--kg-atlas--A5a-07.md`, `requests/reader-books--kg-atlas--A5a-06.md` (first builder).
- `requests/kg-generator--kg-atlas--A10e-02.md` — `reviewed {decisions, items, units}` in review.json once mirrored.
- `requests/timeplace-places--kg-atlas--A9d-25.md` — size key and title for the /places map.
- `requests/home-journeys-network--kg-atlas--A9d-25.md` — units, guard and colour key for the journey strips.
- `requests/letters-people--kg-atlas--A9d-22.md` — no "Month by month" chart under five months.

## Requests to kg-atlas (to answer)

- `kg-atlas--kg-panel--A5a-05.md` — keep kg-panel's not-found branch in ConceptPage (kept).
- `kg-atlas--kg-generator--A5a-03.md` — new data: claims with `vb`/`at`, `same`, review keys (gaps, priorities,
  critical, trace, notHisWords, notRead).
- `kg-atlas--sync--A10e-04.md` — say what happened to an id that left (`gone.json`, not yet published).

## Still open

A5a-01, A5a-02, A5a-06, A5a-21, A5a-22, A5a-26, A5a-29, A5a-31, A13-14, A9d-22, A5b-29, A5b-34.

## Not checked

## Next
