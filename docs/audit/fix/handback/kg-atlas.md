# Hand-back — kg-atlas (knowledge hub, concept galaxy, concept and subject pages, themes over time)

**Status: complete — 6 Dec 2026, 08:00 UTC (second builder, from ~05:50 UTC).** 25 findings: **24 fixed, 1 needs-owner**
(A10e-02). Status lines: `docs/audit/fix/status/kg-atlas.jsonl` (last line per finding wins).

Owns `src/features/kg/atlas/**`, `src/features/kg/time/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-atlas`
(`build.sh` builds the tree into `dist/` and waits for vite's project lock; `serve.mjs` on port 5328 was stopped at the end).

## How it was checked

Every finding on a scratch build of this tree with Playwright (`check.cjs <IDs>` — one function per finding, results
`out/<tag>.json`: before, after … after4 — and `review.cjs`, `hub.cjs`, `a9b.cjs`, `few.cjs`, `links.cjs`, `time.cjs`,
`galaxy2-4.cjs`, `st/run.cjs`), at 1440 and 375 px. The work on the new digest (U2 step 1, below) with kg-generator's full
scratch digest (`…/w5/kg-generator/out2/kg_full`) routed into the browser in place of `public/kg` (`u2.cjs`, `shots.cjs`),
plus a synthetic `gone.json` / `redirects.json` / `notRead`. axe (`axe.cjs`) on the concept page, the review page (critical
list open), a "replaced" address and /knowledge/time in light, dark and sepia: 0 violations. `npx tsc --noEmit -p .`: none in
my files (07:52; another builder's `src/components/RichText.tsx` had two errors at 07:45, not mine).

## Findings

| ID | status | what |
|---|---|---|
| A5a-07, A5a-08, A5a-29 | fixed | one concept search (`atlas/search.ts`): diacritics, everyday spellings, aliases; same-name entries most mentioned first; the palette finds other names too |
| A5a-17, A5a-18, A5a-19, A5a-25, A5a-33 | fixed | galaxy: selection kept in the free part of the map, map on the first screen, list one tab stop, 44 px targets, focus visible |
| A5a-16 | fixed | unknown subject area / concept: true messages |
| A5a-23 | fixed | hub: "subject areas" everywhere, linked tiles, honest "drawn from" |
| A5a-24 | fixed | review page in plain words, codes only in opened tables |
| A9b-14 | fixed | no role=img around focus stops (also the letters calendar) |
| A5a-01, A5a-02 | fixed | AI text in the UI face with a label, notice first; the words of the source as quotations only (catalogues: kg-catalogs) |
| A5a-06, A5a-21, A5a-22 | fixed | book links carry the passage; figures say what they count; "Show all" and the rest of the places |
| A5a-26, A5a-31, A13-14 | fixed | "Elsewhere in the library" (`atlas/elsewhere.tsx`): person, place, words, catalogues, Across the years |
| A5b-29, A5b-34 | fixed | Themes over time names the lens and thinly tagged years; joined to concepts and to the questions asked |
| A9d-22, A9d-25 | fixed | R11: no chart under five marks; the six charts of the inventory keyed or dropped (parts done by their owners) |
| A10e-02 | needs-owner | the sentence follows `review.json`; the human decisions need the stage 8 record mirrored — the owner's decision |

## Built beyond the findings (requests answered)

- **Statements in the words of the source** (`kg-atlas--kg-generator--A5a-03.md`): on the concept page a statement found
  word for word is set as a quotation ("In the words of the source", the passage `at[1]` exactly as the text has it, its
  place linked); any other is "Summary" with "Rests on" and the passage under it; a speaker who is not Śrīla Prabhupāda is
  named; the item's authority mark; the stage 4 id as anchor. Shared pieces in `atlas/shared.tsx` (`SourceWords`,
  `SourceLink`, `Confidence`, `TierMark`, `readPassage`). "Also recorded as" from `Concept.same`.
- **Review page**: "Part of the extraction is not in this library" banner (`notRead`), "Traced to the text", "Priority for
  review" with the 1,073 critical claims (read when opened, by kind, with passage and id), "Notes on the source files".
- **Ids that left** (`kg-atlas--sync--A10e-04.md`): a merged id opens its record with a note; a gone id says "replaced" /
  "withdrawn" with its date and the entry that took its place.
- **Reading size** (`kg-atlas--songs--A9a-06.md`): the quotations follow `--reading-scale` (1,439 of 1,439 quoted
  characters on Concept_DevotionalService with the new digest).
- All of it reads every new field with care: until `public/kg` is regenerated the pages look as before.
- Also: /knowledge/time — the chosen chip's figure takes the chip's colour (4.36 → 4.53:1, coordinator's note); subject-area
  cards named by their visible text; the Trends link underlined (axe).

## Foreign files touched (small exact edits — for the release notes)

- `src/components/shell/nav.ts` line 72 — description of Review status (A10e-02).
- `src/features/letters/CalendarHeatmap.tsx` — svg `role="img"` → `role="group"` (A9b-14).
- `src/features/reader/VerseHub.tsx` — "Citations by year" only with five years carrying a citation, or while a year is set (A9d-22).
- `src/features/kg/catalogs/Explorer.tsx` — `YearBars` needs five years (A9d-22); `DomainRail` scrolls the current chip into view (A13-14).
- `src/components/CommandPalette.tsx` — concept rows also match their other names (`row[4]`) (A5a-29).
- Kept, by others in my files: kg-panel's not-found wording (ConceptPage); kg-catalogs' `mergeParts` (DomainPage),
  `<caption class="sr-only">` (ReviewPage), lede (TimePage).

## Requests written — state

- `kg-generator--kg-atlas--A5a-07.md` — fifth search field, done. `reader-books--kg-atlas--A5a-06.md` — done.
- `kg-generator--kg-atlas--A10e-02.md` — agreed, waits for the owner. `kg-generator--kg-atlas--A5a-26.md` — next wave.
- `timeplace-places--kg-atlas--A9d-25.md`, `home-journeys-network--kg-atlas--A9d-25.md`, `kg-catalogs--kg-atlas--A5a-02.md` — done.
- `letters-people--kg-atlas--A9d-22.md` — no answer line (that builder had handed back), but the change is in `PersonPage.tsx`.

## Not checked

- `public/kg` is still the 5 Dec digest: the new concept-page and review-page parts were seen only with the scratch digest
  routed in. Recheck once the generator's run has published it.
- The galaxy drawer with the new data; no behaviour flow written in `scripts/qa/flows/` for this package.

## Next (coordinator)

1. Owner: decide how the stage 8 review record reaches the site (A10e-02).
2. After `public/kg` is regenerated: open a concept page and /knowledge/review once.
