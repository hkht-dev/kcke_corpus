# Hand-back — kg-panel (knowledge panel on reading pages, knowledge view of one text)

**Complete — 6 Dec 2026, 08:31 UTC.** Two builders: the first was stopped at 05:36 UTC by a usage limit (its edits
are in commit 22a5f58); the second continued from about 05:50 UTC to the end. Owned: `src/features/kg/panel/**`.
Every finding of the package is marked `fixed` (8 of 8), and roadmap U2 step 1 (`U2-step1-panel`) too. Every request
addressed to this package is answered in its file. Nothing is written to git by this package.

Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-panel/` — `build.sh` builds the tree into `dist/` and serves it
on port 5326 (`dist0/` on 5327 was the build of 04:47, before any change of this package); the checks are in `qa/`.
Both servers are stopped at the end.

## Findings (all marked)
| ID | status | how it was checked |
|---|---|---|
| A5a-05 | fixed | `qa/a5a05_check.cjs` (old digest: chips ask first, never "Concept not found") and `qa/a5a05_real.cjs` (kg-generator's scratch build, and again `LIVE=1` on the digest installed at 08:11 UTC: 153 linked / 31 plain chips exactly as marked, 10 links followed, every concept page opens); flow `audit-kg-chip-door` |
| A5b-18 | fixed | `qa/cls.cjs` (PerformanceObserver, fast 4G / slow 4G): 0.50 / 0.27 / 0.37 / 0.81 → 0.0001–0.0003 |
| A9b-10 | fixed | `qa/a9b10_axe.cjs` (axe color-contrast, 3 themes) + `qa/bar_check.cjs` (every text node of bar and placeholder, ancestor opacity counted) |
| A5b-20 | fixed | `qa/unit_check.cjs` at 375 px (part numbers 44×44, map dots 44 px hit circle, "+1 more" 46×44) |
| A5b-21 | fixed | `qa/unit_check.cjs`: Chromium download names (ASCII, .json), content id unchanged |
| A5b-24 | fixed | `qa/bar_check.cjs` (222 checks: 3 themes × 375/1440 px × verse, talk, letter, chapter) |
| A5b-25 | fixed | `qa/panel_targets.cjs` at 375 px, every tab of the open panel |
| A5b-28 | fixed | `qa/unit_check.cjs`: a second-recording address goes to the first file's view with a note, no 404, Back works |
| U2-step1-panel | fixed | `qa/u2_check.cjs` (37 checks; `LIVE=1` on the installed digest: 37 of 37 for the new parts); flow `audit-kg-source-words` (now runs and passes, desk and phone); screenshots `shots/u2_*.png` |

## What was changed
Own files (`src/features/kg/panel/`):
- **A5a-05** `door.ts` (new: a chip is a link only when the page knows the concept has a record — the digest's mark
  `concepts[i][3]`; with an older digest the chip asks first), `kgview.ts` (`conceptPage`, `onceNote`, `doorAnswer`,
  `is404`), `sections.tsx` (ConceptChip, legend), `ConceptMap.tsx` (hollow dots).
- **A5b-18** `UnitPage.tsx` (`ready`, `Holding`), `routes.tsx` (screen-tall fallback), `ConceptMap.tsx` (width before paint).
- **A9b-10 / A5b-24** `KnowledgePanel.tsx` (`BarTitle` with `<KgNotice inline/>`; placeholder quiet by colour, not opacity).
- **A5b-20 / A5b-25** `UnitPage.tsx`, `ConceptMap.tsx` (44 px hit areas), `sections.tsx` (`MORE`, SegMark).
- **A5b-21** `UnitPage.tsx` (`fileStem`). **A5b-28** `UnitPage.tsx` (`TalkUnit`: to the first file + note).
- **U2 step 1** `sections.tsx` (rewritten: `SourceQuote` — the passage in the reading face with its place as a link;
  `Item` with the "In the text" toggle; a point that is the words of the text set as that quotation; `Marks` for an
  item's own authority and critical review priority; `LeftOut` "N of M shown"; "+N more steps"), `kgview.ts`
  (`passageAt`, `passagePlace`, `passageHref`, `tierNote`, `pageAnchors`, `MERGED`, `left`/`cut`/`uid` in the view),
  `UnitPage.tsx` and `KnowledgePanel.tsx` ("By the publishers — not Śrīla Prabhupāda's own words …" from `by`/`byNote`).
- **Requests answered here (in my files):** A9a-14 (`NoSuchText`: an id that names no text), A9b-22 (`pageAnchors`: no
  id twice on a page; section headings h2 when there is no part h2), A10a-10 (page titles through `usePageTitle`, a
  letter's heading "To …" and its date), A2a-05 (see below), A9d-11 / A9d-06 (see below).
- **A2a-05** `KnowledgePanel.tsx`: the panel reads the text's stage 4 coverage first (`useStage4For`, the same detail
  shard the Stage4Card loads — no second request) and holds the bar's place only for a text with notes. Rule
  (`foretell`): no stage 4 file, or every count but the relationship records 0 → no placeholder. Checked by program on
  all 31,140 texts with three digests: exactly the texts whose unit is absent or empty, none with notes
  (`qa/empty_predict3.py`). The notes are still asked for, so a wrong guess costs a shift, never a note.
  `qa/flicker.cjs`: empty talks/letters "nothing drawn throughout"; texts with notes: placeholder, then the bar at the
  same height. The placeholder carries `data-kg-placeholder`.
- **A9d-11 / A9d-06** `UnitPage.tsx` "At a glance": `<Stat size="sm">` tiles (figures marked `data-figure`); the bar's
  name is a `.label`.

Foreign files (small exact edits, each noted to its owner where it matters):
`src/features/kg/atlas/ConceptPage.tsx` (not-found branch; kg-atlas kept it, 07:57), `src/features/kg/catalogs/BrowsePage.tsx`
(`useCardsReady`), `src/features/reader/Chapter.tsx`, `src/features/letters/LetterCard.tsx`, `src/features/pipeline/parts.tsx`,
`src/features/shell/TimeLens.tsx` (one line each, A9b-10), `src/features/kg/KgNotice.tsx` (`inline`), `src/components/Guarded.tsx`
(slot height 95 px on a phone), `src/features/letters/LettersExplorer.tsx`, `src/features/letters/PersonPage.tsx` (key line
beside `<KgNotice compact/>`), `scripts/qa/flows/knowledge.mjs` (one line: 14.8-panel reads `dd, [data-figure]`).
New: `scripts/qa/flows/audit-kg-panel.mjs` (flows `audit-kg-chip-door`, `audit-kg-unit-unknown`, `audit-kg-source-words`).

## Checked at the end (08:03–08:30 UTC, production build of the tree, data installed at 08:07/08:11 UTC)
Type check of the whole tree 0 errors (shared run of 08:20:22). Flows on desk and phone: `audit-kg-chip-door`,
`audit-kg-unit-unknown`, `audit-kg-source-words`, `14.8-panel`, `14.9-notice`, `audit-hl-A7b-01-study-notes`,
`audit-talk-more` — all pass (the highlights flow skips on a phone by design). `qa/bar_check.cjs` 222/222,
`qa/unit_check.cjs` 50/50, `qa/dupid_check.cjs` all, `qa/a9a14_check.cjs` all (its "letter without notes" now uses an
empty letter: the 44 letters that had no file have notes since 08:07), axe on three unit pages at 1440/375 px — only
`target-size` reports on parts not yet drawn (`content-visibility: auto`); with every part drawn: none.

## Requests
Written by this package: `kg-generator--kg-panel--A5a-05.md` (the chip mark — built, 06:35), `kg-atlas--kg-panel--A5a-05.md`
(kept, 07:57), `kg-catalogs--kg-panel--A5b-18.md` (a note: keep the hold of the six cards).
Answered here: `kg-panel--kg-catalogs--A9a-14.md`, `kg-panel--kg-generator--U2-step1.md`, `kg-panel--pipeline--A10a-10.md`,
`kg-panel--kg-catalogs--A9b-22.md`, `kg-panel--design-ui--A2a-05.md`, `kg-panel--design-ui--A9d-11.md`.

**For the coordinator — marks that wait on these answers** (their builders have handed back): A9b-22 (kg-catalogs,
`partly`), A10a-10 (pipeline, `partly`), A2a-05, A9d-11, A9d-06 (design-ui, `partly`) — each can now be `fixed`.

## Not checked
Firefox and Safari (Chromium only); a screen reader (only roles, names and `aria-expanded` were checked by program);
the published site (local production build only; no gate file, server or `supabase/**` file touched, so the lock suites
were not needed for this package).

## Seen, not mine
- Talk and letter pages: the remaining layout shift is in the right column — the "Earlier / later talk" card moves the
  stage 4 marker down 203 px at about 20 s on fast 4G (CLS 0.0186 on /lectures/740419_MW_HYDERABAD at 1440 px), the
  "Same day" card on /letters/LTR_19760928_UNKNOWN_2_001 (0.059) — talks / letters-people.
- `/read/BG/BG_2`: the cells of the chapter's citation strip (`button[data-cell]`) fail axe color-contrast — reader's.
- The shared Bookmark button is 78×42 px on a phone (`src/components/BookmarkButton.tsx`).
- A letter whose recipient the index calls "unknown 2" is headed "To unknown 2" on the letter page and on its knowledge
  view alike (the index's `to`) — letters-people may want a wording for unknown recipients.
- `KnowledgeSlot` (`src/components/Guarded.tsx`) still reserves the bar's height until the notes answer; with the same
  foresight it could skip that for a verse without notes (there is none today).

## Next to build
1. A10b-36: mark the sentence itself on the reading page. The passage link now opens the paragraph (verse `#pN`, marked),
   the segment (`#S07`) or the chapter part (`#S01`); the words are known (`KgPart.ps`), so the reading pages could
   find and mark them (reader, talks, letters).
2. Anchors the links could use: a talk's turns (`#S07T002`) and a letter's paragraphs (`#b3`) — talks, letters-people.
3. Highlights: a passage shown in `figure[data-source-words]` is the words of the source and could be kept as a
   quotation with its reference (unlike the AI text around it, which stays a study note, A7b-01).
4. Review priority: only "critical" is marked; the other levels could link to the reviewers' page.
5. Roadmap U2 steps 2–3.
