# Hand-back — kg-panel (knowledge panel on reading pages, knowledge view of one text)

**Running record — in progress (second builder, started 6 Dec 2026, about 05:50 UTC).** The first builder was stopped
at 05:36 UTC by a usage limit; its edits are in commit 22a5f58 (the tree type-checks there). It marked one finding
(A5a-05 `partly`). This file is kept current: if this builder is stopped too, continue from "In progress" below.

Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-panel/` — `build.sh` (builds the tree into `dist/`, serves it
on port 5326; waits while another vite build holds the lock), `dist0/` = the build of 04:47 (before any change of this
package) served on 5327 for before/after; checks in `qa/` (below).

## Done (marked)
| ID | status | how it was checked |
|---|---|---|
| A9b-10 | fixed | `qa/a9b10_axe.cjs` (axe-core color-contrast, 3 themes, new vs 04:47) + `qa/bar_check.cjs` (skeleton held back, every text node with ancestor opacity) |
| A5b-24 | fixed | `qa/bar_check.cjs` (222 checks: 3 themes × 375/1440 × verse, talk, letter, chapter); screenshots of the key lines on /letters and /people |
| A5b-18 | fixed | `qa/cls.cjs` (PerformanceObserver, fast 4G / slow 4G): 0.50 / 0.27 / 0.37 / 0.81 → 0.0001–0.0003 |
| A5b-20 | fixed | `qa/unit_check.cjs` at 375 px (part numbers 44×44, map dots 44 px hit circle, "+1 more" 46×44) |
| A5b-25 | fixed | `qa/panel_targets.cjs` at 375 px, every tab of the open panel (segment marks 44×44, "Show all" / "+N more" 44 high) |
| A5b-21 | fixed | `qa/unit_check.cjs`: Chromium download names (ASCII, .json), content id unchanged |
| A5b-28 | fixed | `qa/unit_check.cjs`: second-recording address → first file's view with a note, no 404, Back, deep link kept |

## What was changed (all in the tree)
- **A5a-05** `src/features/kg/panel/door.ts` (new): a concept chip / map dot is a link only when the page knows the
  concept has a record: the digest's mark (`concepts[i][3]`: 1 / 0, now in the contract of `src/lib/kg.ts`), else the
  chip asks first (reads the one shard the concept page would read, same query key) and opens the page or stays,
  turns dashed and says "recorded once, in this letter — no page of its own". `kgview.ts` (`conceptPage`,
  `onceNote`, `doorAnswer`), `sections.tsx` (ConceptChip, legend), `ConceptMap.tsx` (hollow dots). Foreign:
  `src/features/kg/atlas/ConceptPage.tsx` not-found branch (no "merged", KgNotice, search link) — note to kg-atlas.
- **A5b-18** `UnitPage.tsx` (`ready`, `Holding`), `routes.tsx` (screen-tall fallback), `ConceptMap.tsx` (width
  measured before paint); foreign `src/features/kg/catalogs/BrowsePage.tsx` (`useCardsReady`) — note to kg-catalogs.
- **A9b-10** `KnowledgePanel.tsx`; foreign one-line edits: `src/features/reader/Chapter.tsx` (row actions not faded),
  `src/features/letters/LetterCard.tsx` (year), `src/features/pipeline/parts.tsx` (selected count),
  `src/features/shell/TimeLens.tsx` (empty years).
- **A5b-24** `KnowledgePanel.tsx` (`BarTitle` with `<KgNotice inline/>`); foreign: `src/features/kg/KgNotice.tsx`
  (`inline` variant, kg-catalogs), `src/components/Guarded.tsx` (slot height 95 px on a phone, shell-features),
  `src/features/letters/LettersExplorer.tsx` and `PersonPage.tsx` (key line "✦ with a number counts the key points…"
  beside `<KgNotice compact/>`, letters-people).
- **A5b-20 / A5b-25** `UnitPage.tsx`, `ConceptMap.tsx` (Voronoi-cut 44 px hit areas), `sections.tsx` (`MORE`, SegMark).
- **A5b-21** `UnitPage.tsx` (`fileStem`). **A5b-28** `UnitPage.tsx` (`TalkUnit`: Navigate to the first file + note).

## In progress
- A5a-05: the generator's mark (`rec`) is in the contract (kg-generator, 06:04); the digest is not rebuilt yet. Left:
  behaviour test `scripts/qa/flows/audit-kg-panel.mjs`; check against kg-generator's scratch output.
- Request in: `requests/kg-panel--kg-catalogs--A9a-14.md` (unit page for an id that names no text) — next.
- U2 step 1 (each statement opens at the passage it rests on): the fields are now in `src/lib/kg.ts` (`KgPassage`,
  `KgTrace.p`, `KgPart.ps`, `vb`, `by`/`byNote`, `more`); to be built in `sections.tsx` / `UnitPage.tsx`, mark id
  `U2-step1-panel`.

## Seen, not mine
- `/read/BG/BG_2`: the cells of the chapter's citation strip (`button[data-cell]`, "10", "11", "12") fail axe
  color-contrast (2.6–4.2:1 light, 1.7–3.5:1 dark) — reader's.
- The shared Bookmark button is 78×42 px on a phone (`src/components/BookmarkButton.tsx`).

## Requests written
- `requests/kg-generator--kg-panel--A5a-05.md` (one bit per concept chip: has a record or not) — taken up by
  kg-generator (contract in `src/lib/kg.ts` at 06:04; no answer line yet).
- `requests/kg-atlas--kg-panel--A5a-05.md` (note: keep the not-found wording of `ConceptPage.tsx`).
- `requests/kg-catalogs--kg-panel--A5b-18.md` (note: keep the hold of the six cards in `BrowsePage.tsx`).
