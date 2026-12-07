# Hand-back — kg-catalogs (knowledge catalogues, Question atlas, KgNotice / FamilyMark / kg routes)

**Complete — 6 Dec 2026, about 07:40 UTC (second builder).** The first builder was stopped at 05:36 UTC by a usage
limit; its edits are in commit 22a5f58. This builder took over at about 05:50 UTC. Every finding of the package is
marked (`docs/audit/fix/status/kg-catalogs.jsonl`): **11 fixed, 1 partly**. Nothing was committed: builders do not
write to git. The tree type-checks (`scripts/ops/tsc_status.sh`: 0 errors at 07:27 UTC) and builds.

## Findings

| id | status | in one line |
|---|---|---|
| A3a-34 | fixed | (first builder) under the lens, entries dated to a month or year stay |
| A5b-02 | fixed | one source for every figure of a screen; index = files (kg-generator); a domain in parts is one domain |
| A9c-04 | fixed | atlas: 5 files on first load, the facet columns replace the 15 year files; questions: first screen from the index's samples |
| A5b-06 | fixed | each catalogue says it is a selection, from how many, and what the hub's larger figure counts |
| A5b-11 | fixed | phone toolbar one row (100 px with its status line, was 252); first entry at 685–713 px of 812 (was 803) |
| A5b-15 | fixed | name fold + labels instead of ids + no cut names (kg-generator) + names joined through `extraIds` |
| A5b-26 | fixed | atlas on phones: 44 px clear button, a 44 px year select; the year columns are a picture |
| A9a-14 | fixed | unknown address ≠ unreadable file on the catalogue, subject-area (kg-atlas) and unit (kg-panel) pages |
| A9b-13 | fixed | target size 0 on my 11 routes and on the other routes of the finding; /explore/atlas: list alternative |
| A9b-22 | **partly** | four of five slips done; two unit-page slips asked of kg-panel |
| A9d-10 | fixed | the display face never runs to a third line (0 at 1440 and 375 px) |
| A9d-19 | fixed | no other AI wording on the atlas, time and pipeline pages |

## What I took over, and my judgement of it
- The first builder's change set (`git diff 218e415 -- src/features/kg/catalogs src/features/kg/asked
  src/features/kg/KgNotice.tsx`) was checked in a real browser and kept: lazy reading of the domain files (largest
  first, the rest on scroll / search / filter / sort / lens), the figures from one place, the facet columns read when
  present, the "Domain not found" page, the samples of the questions page (file named by the index — sound; kept).
- Problems I found in it and fixed:
  - on a phone the first entry started at 927 px of an 812 px screen (a 128 px progress box and the selection sentence
    above the list): the box is now one status line of the toolbar, "Surprise me" a 44 px dice in the toolbar's row,
    the status-line controls use `.touch-target`;
  - the selection sentence gave "308,060 the extraction found" (the hub's count of every question noted, repeats
    included); it now gives `index.extracted` (198,605 different questions) and names the hub's figure;
  - contrast of my chips: the chosen chip's figure was 4.36:1, chips matching nothing faded to 3.1:1 — now the chip's
    own colour, and a dashed rim instead of the fade.

## Built beyond the findings (from kg-generator's new data and the requests in)
- **Śrīla Prabhupāda's own questions** (A2a-26, `own` / `whoIx −3`): a group of their own under "Who asked"
  (`?who=_own`), "Śrīla Prabhupāda’s own question" on the card instead of "Asker not recorded", "37 his own" in the stat,
  the figure in the lede. The extraction's `note` is shown after the question in quieter type (older files: split off `q`).
- **A domain in parts** (`history-sacred-history` + `-2`, label "(2)", new with the larger stories catalogue): one chip,
  one domain page, one figure, read file by file (`mergeParts`, `filesOf` in `lib.ts`; also kg-atlas's subject-area count).
- **Cast joined through concept records** (`extraIds`): "Nārada" and "Nārada Muni" are one chip; never an initiated name
  (dāsa, brahmacārī) with the deity of that name. Left: Vasudeva / Vāsudeva still fold to one key (no record links them).
- **`?talk=<id>` on the Question atlas** (talks-ui's request): only that talk's questions, every figure of them, a
  removable chip "Talk: <title>".
- **AI-written text in the sans face** (kg-atlas's request A5a-02): sentence titles, instruction titles, the atlas wording,
  every summary; the pull-quote rule on Views answered is gone. The display face still only for names that fit two lines.

## Files of other packages touched (small exact Edits, each named in `--files` of the finding)
| file | owner | change | finding |
|---|---|---|---|
| `src/features/kg/atlas/DomainPage.tsx` | kg-atlas | catalogue count of a domain in parts (`mergeParts`) | A5b-02 |
| `src/features/kg/atlas/ReviewPage.tsx` | kg-atlas | `<caption class="sr-only">` on the three tables | A9b-22 |
| `src/features/kg/time/TimePage.tsx` | kg-atlas | lede: "as the knowledge layer records them" | A9d-19 |
| `src/features/kg/panel/sections.tsx` | kg-panel | `Questions`: only the first of two alike questions carries the anchor | A9b-22 |
| `src/features/reader/BookToc.tsx` | reader-books | chapter links 6 px apart (`gap-1.5`; the phone picture keeps 3 px) | A9b-13 |
| `src/features/reader/VerseHub.tsx` | reader-verse | talk title and passage links `sm:inline-flex sm:min-h-6` | A9b-13 |
| `src/features/letters/LetterCard.tsx` | letters-people | `<div role="listitem">` around the `<article>`; place link `-my-1 py-1` | A9b-13, A9b-22 |
| `src/features/letters/PersonPage.tsx` | letters-people | same wrapper on both cards; date and place links `-my-1 py-1`; meta row `mt-2` | A9b-13, A9b-22 |
| `src/features/letters/PeoplePage.tsx` | letters-people | same wrapper | A9b-22 |
| `src/features/network/NetworkPage.tsx` | network | year sliders `h-6` (24 px) | A9b-13 |
| `src/features/pipeline/Maintainers.tsx`, `PipelinePage.tsx` | pipeline | "(AI-extracted, pending review)" instead of "what the AI model extracted" | A9d-19 |

The QA flow `scripts/qa/flows/audit-letters-people.mjs` waits for `[role="list"][aria-label="Letters"] article`: still
true (the article is kept inside the new list item).

## Requests
Out (all answered except the last):
- `kg-generator--kg-catalogs--A9c-04.md` — built (facet columns, `kinds`/`years`, samples in the index). My follow-up
  note at the end: count partial dates in `years`; samples in a file of their own would keep the index at 2 KB; keep the
  naming of domains in parts.
- `kg-generator--kg-catalogs--A2a-26.md` — built (`own`, reviewed list, 14 replies left out, `note`, `w`).
- `kg-generator--kg-catalogs--A5b-02.md` — built (index = files).
- `kg-generator--kg-catalogs--A5b-15.md` — built (labels, no cut names, `extraIds`).
- `kg-panel--kg-catalogs--A9a-14.md` — done by kg-panel (unit page for a text that does not exist).
- `kg-panel--kg-catalogs--A9b-22.md` — **open**: the same question in two parts gives id `q-eiaynp` twice on
  `/knowledge/unit/l/660219_BG_UNKNOWN_NEW_YORK`; the "In brief" h3 of `/knowledge/unit/v/BG_2_13` stands under the h1.

In (answered in each file):
- `kg-catalogs--kg-panel--A5b-18.md` — honoured (cards wait for their data; route placeholder as tall as the screen).
- `kg-catalogs--talks-ui--A10b-08.md` — built; talks-ui to carry `talk` in `QuestionSwitch` and add the talk-page link.
- `kg-catalogs--kg-atlas--A5a-02.md` — built, without new "Summary" labels (every card already names itself).
- `kg-catalogs--kg-generator--A10e-03.md` — part 2 built (`own`, `note`); ids for saved items / `?pick=`, `at`
  passages and `gone.json` not in this pass (plan in the answer: the saved-items side must read both keys).

## For the coordinator
1. Commit the working tree (my files and the foreign edits above).
2. kg-generator's real run had not reached `public/kg` at 07:35 UTC. After it lands:
   `python3 /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/asked_cols.py --check public/kg` (must print 0
   differences) and `…/py/cat_index2.py --check public/kg` (only `years` may differ, until kg-generator counts partial
   dates); open `/knowledge/asked`, `/knowledge/questions`, `/knowledge/stories` (one "History / Sacred History" chip).
3. A9b-22 closes when kg-panel answers its request; then mark it fixed.
4. Tell the owners of the files in the table above that I edited them (small, exact).
5. Seen outside my findings: `text-faint` on `bg-accent-soft` is 4.36:1 on `/people/satsvarupa`
   (`.bg-accent-soft.py-1.5.px-3 > .text-faint.tabular-nums`, letters-people) and `/knowledge/time`
   (`button[data-v="l"] > .text-faint.tabular-nums`, kg-atlas) — the fix I used: the chip's own colour when chosen.
6. Suggestions: show `w: 2` atlas wordings as the speaker's words (quotation marks, with the asker); key saved catalogue
   entries and `?pick=` by `CatalogItem.id` together with the saved-items package (A10e-03).

## How it was checked (scripts in /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs)
- Builds of the tree served by `scripts/qa/serve.mjs`: port 5330 with the present `public/kg`, port 5331 with
  kg-generator's full scratch build (`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/out2/kg_full`). Both
  servers are stopped.
- `js/figures.cjs` (A5b-02 figures), `js/atlas.cjs` (atlas requests and chart figures), `js/firstload.cjs` (data files
  of a first visit), `js/audit.cjs` (axe-core 4.14.1 rules target-size, heading-order, landmark-unique, duplicate-id,
  aria-allowed-role …; R9 line count; phone toolbar and first entry), `js/look.cjs` (page text, screenshots in `shots/`).
- `py/asked_cols.py`, `py/cat_index2.py`, `py/cast_fold.py`, `py/cast_ids.py` (data checks).

## Partly-done pass (third account, from 2026-12-07T05:57Z)

Requests of kg-generator `talks-ui--kg-generator--A10b-36.md` and `kg-catalogs--kg-generator--A10e-03.md` (parts 1 and 3),
done in one pass for talks-ui, reader-books and kg-catalogs; both findings (kg-generator's) marked **fixed**. Answers in the
request files.

- **A10b-36 — open at the sentence:** `?mark=<words>` with `#S07` (talk) / `#S03` (prose chapter): the words are looked for
  inside the segment / from the passage on (`findPassage` in `src/features/lectures/find.ts`, the find's folding), painted
  with the find's soft tint and brought into view; not found → as before. Files: `src/features/lectures/find.ts`,
  `src/features/lectures/LecturePage.tsx` (talks-ui), `src/features/reader/Prose.tsx` (reader-books, `usePlace` / `goTo`).
  Foreign, small: `src/features/kg/panel/kgview.ts` (`passageHref` gains `words`; new `passageOn`, `withMark`),
  `src/features/kg/panel/sections.tsx` (one argument), `src/features/kg/atlas/shared.tsx` (`passageLink` → `passageOn`).
- **A10e-03 — catalogue ids:** `src/features/kg/catalogs/lib.ts` (`Row.hid`, `isPicked`, `unitOfId`, encoded `itemHref`),
  `Explorer.tsx` (pick by either key; "This entry is no longer in the catalogue"), `parts.tsx` (`Save` reads the old key;
  `RestsOn` — the words of the source, `SpotlightOpen`), `InstructionsPage.tsx` (`RestsOn` in the rows).
- **Tests:** new `scripts/qa/flows/audit-kg-passage.mjs` — `audit-talk-mark`, `audit-chapter-mark`, `audit-catalog-pick`:
  pass twice at desktop and twice `--mobile` (scratch build, port 4991). Also pass: audit-kg-source-words, audit-prose-place,
  14.5-catalogue, 14.5-catalogues, 14.4-concept, 14.7-review, audit-talk-questions, audit-talk-bar, audit-talk-shift.
  Probes: 40 random talk passages 39 → (after the speaker-label fix) the miss is handled; 40 random chapter passages 40/40;
  screenshots of the cards and the notice at 1280 and 375 px, no overflow, no console errors. `npx tsc --noEmit -p .`: 0.
- **Not checked:** browsers without the Highlight API (the selection stands in; not run); Safari; a talk with "his words
  only" on at arrival (off by default on a fresh page). The mark stays painted until find is opened or the page is left (it
  is not cleared when the reader scrolls on). `gone.json` (A10e-04) not used; `pr`/`tier`/`more` on entries not shown.
- **Data runs:** none needed (the digest already carries ids and passages).
