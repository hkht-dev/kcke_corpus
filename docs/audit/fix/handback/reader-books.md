# Hand-back — reader-books (Library, book contents, chapter pages, prose chapters)

**Status: complete — 6 Dec 2026, 09:26 UTC** (follow-up run 08:57–09:26 UTC; second builder 05:50–08:06). Every
finding of the slice is marked (`docs/audit/fix/status/reader-books.jsonl`): **8 fixed** (A1a-22 and A10c-03 closed in
the follow-up run), 0 open. A1a-03 (reader-verse's finding) is marked **fixed** under reader-verse — the whole finding.
Every request addressed to reader-books is answered in its file.

## Follow-up run (08:57–09:26 UTC)

Scratch `/tmp/claude-0/s/494554464780/scratchpad/b/reader-books/` (build `dist/`, served on port 5538 by
`scripts/qa/serve.mjs`, stopped at the end; probes in `probe/`: `cls.cjs` layout shift, `look.cjs` tiles per width,
`phone.cjs` / `hit.cjs` phone targets).
- **A1a-03, /read (`Library.tsx`)** — reproduced 0.0015 / 0.040 / 0.090 (1440 / 768 / 375). The figure tiles are a grid
  in an `@container` (three columns from 22rem of card width, else two with "Words" across both; two tiles: two
  columns): the layout follows the card's width only, never the figures. The lede's total sits on an unseen "00,000"
  with a dash over it while loading (the lede re-wrapped: 0.008 at 375). Now 0.0001 / 0.0003 / ≤ 0.0005, also with the
  manifest held back 1.5 s.
- **Found on the way and fixed:** `/books/BBD/BBD_TITLE` 0.0115 at 375 (the "Begin reading" button came with
  books.json after the page — a heading-only file waits for the index, `Prose.tsx`); `/read/BG` 0.025 / 0.047 at
  1440 / 768 ("Before the chapters" came with books.json — `Contents` in `BookToc.tsx` waits for it when the book has
  front matter). All three title pages tried, all verse contents, `/books`, a prose chapter: ≤ 0.0001.
- **Phone heat map (`BookToc.tsx`)**: the link copy of the heat map was only hidden by CSS on a phone (0 × 0 links
  before the chapter list), so flow `11.7-library` failed on a phone (it opens BG_18 from `/read/BG`). Now one
  `HeatCells`, a picture when `usePhone()` (matchMedia below 40rem). 11.7-library passes on the phone.
- **A1a-22** closed (reader-verse answered the verse-page part; checked at 375: every control under 44 px has a 44 px
  hit area). **A10c-03** closed (the coordinator's documents now say "402 sections").
- New flow `audit-library-shift` (holds manifest.json back on /read and books.json back on a title page; shift < 0.02).
- Checks (build of 09:17): `npx tsc --noEmit -p .` 0 errors; flows desktop 13/13 (my ten + `11.7-library`,
  `1.4-position`, `2.5-flows`) and phone 10/10 (three are desktop-only), no retries; smoke `/read`, `/books` desktop and
  phone 28/28; design rules: no file of mine above the baseline.
- Not checked: light and sepia themes for the layout shift (the theme changes colours, not sizes); Firefox / Safari
  (the shift flow skips outside Chromium).

Owns `src/features/reader/{Library,BookToc,Chapter,Prose,routes}.tsx` and `src/features/reader/proseText.ts` (pure text
preparation and place helpers of the prose chapters, no React — written by the first builder, finished here).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/reader-books` (build into `dist/`, served on port 5308 by
`scripts/qa/serve.mjs`; the server is stopped at hand-back). From 06:14 to ~06:59 the tree did not build (other
builders' half-edited files), so some checks of that hour ran on a copy of the tree (`snap/`); **every result below is
from the real tree** (builds of 07:35, 07:49 and 07:54).

## Where the first builder stopped (05:36 UTC, usage limit)

Nothing marked. In the tree (commit 22a5f58): `proseText.ts` (new) and a rewritten `Prose.tsx` — labels of link code
as the file writes them, the nine short verses of SSR keep their first line, a table drawn as a table, the line-break
backslash off, every block with its paragraph number and span; addresses `#p12`, `#c3456`, `#S03`, the address follows
the reading, the place remembered and offered, ← → turn chapters; /books figures from one `census`; front matter of
the Gītā leads on to chapter 1; authorship shown once books.json carries `by`. It was in the middle of the browser
check of the place logic.

## Judgement of the first builder's change

Sound; kept and finished. `check_prose.mjs` over all 402 files: 0 account / order / heading-line failures; each
difference from the code before this build has a reason named in A12-11. Two faults found and fixed: `/read` listed a
prose place as a broken chip (Library.tsx now lists verse chapters only), and `/books/POP/POY_CH04` asked for a file
that does not exist (the file is now asked for at once only when the stem begins with the book's code).

## Findings

| finding | status | note |
|---|---|---|
| A12-11 | fixed | proseText.ts / Prose.tsx; all 402 files by program and all 402 pages in the browser |
| A1a-07 | fixed | wrong book / letter case / unpadded number put right; "Chapter not found", "Book not found" |
| A1a-17 | fixed | address follows the reading; typed hash; grid jump; grouped verse; no stale write over a new address |
| A1a-29 | fixed | one way through a book: address, memory, offer, ← → on verse and prose chapters |
| A1a-30 | fixed | "Before the chapters" on /read/BG; BG_1 Previous = Introduction; front matter leads on |
| A9b-09 | fixed | grid tint capped at 0.5, numbers in --ink: ≥ 4.92:1 in all three themes |
| A1a-22 | fixed | heat map a picture on phones (no links in the page since the follow-up run), verse labels and bookmark 44 px; the verse page done by reader-verse |
| A10c-03 | fixed | one count everywhere (402 files, 334 chapters in 18 books — manifest.prose); the coordinator's documents say "402 sections" |
| A1a-03 | fixed (reader-verse's) | /read tiles by card width, lede slot; title pages and /read/BG wait for books.json — follow-up run |

## Requests

Written by reader-books:
- `requests/index-a--reader-books--A10c-03.md` (first builder) — done by index-a: `manifest.prose`, `proseBooks[].numbered / sections`.
- `requests/provenance--reader-books--A10c-03.md` — done by provenance (07:08): About's tile "Prose-book files" 402, "334 chapters in 18 books".
- `requests/reader-verse--reader-books--A1a-22.md` — the verse page's small targets; **no answer yet**.

Received and answered (answer at the end of each file):
- `reader-books--kg-atlas--A5a-06.md` — done: `#S<n>` read and marked (1,145 passages checked; all found).
- `reader-books--timeplace-places--A3b-17.md` — done: reading-plan links on /books/<code>, /read/BG, /read/ISO/ISO,
  /read/NOI/NOI (`bookJourneySlug`, `scripturePlanSlug` of journeys/definitions.ts); all six targets open.
- `reader-books--shared-build--A12-06.md` — done: a last paragraph that is only another chapter's heading is left out
  and said under the text (exactly BBD_CH01–04, EKC_CH01–05); final result written in the file.
- `reader-books--upstream--A1a-15.md` — done (07:45): the sentence of `index/source_notes.json` for BBD_CH01 at the
  head of the text, "Source file: …", small and muted, outside the text. Prose.tsx has its own small hook
  (`useSourceNote`, key `["index","source_notes.json"]`, asked for only when `hasFiguresFile(manifest)`), because
  `useSourceNotes()` is not in data.ts yet (asked of reader-verse) and two builders adding the same export would break
  the build. The text does not wait for the list; the jump to a place does.
- `reader-books--reader-verse--A1a-03.md` — done: /read has its final shape from the first paint (cards with a dash
  per figure, a lede of the same length, `PAGE_FILL`); the short prose pages, "not found" and error pages of my files
  are `PAGE_FILL`. Layout shift measured the finding's way: /read 0.001 (1440) and 0.003 (768); BBD_TITLE 0.002;
  BBD/NOPE, /read/XX, /read/SB/SB_99_99 0.
- `reader-books--reader-verse--A1a-05.md` — done: the invocation is named on the chapter page (`textLabel`,
  `isInvocation`): row, sticky bar, minimap cell "Inv.", controls; no "2.1.0" on /read/SB/SB_2_01.
- `reader-books--reader-verse--A1a-23.md` — done: the cantos / līlās of /read/SB and /read/CC are the shared `<Tabs>`
  with `<TabPanel>`s: one Tab stop, ← → Home End.
- `reader-books--search--A4a-36.md` — done: "Search in this book" (`/search?book=<CODE>`) on the contents of every
  book and as an icon button on every chapter page (44 px on phones).
- `reader-books--design-ui--A9d-11.md` (arrived after the hand-back; done at 08:06) — the 13 figures of /read's book
  cards are `<Stat size="sm" tone="verses">` (A9d-11), the verse labels of chapter pages `.label` instead of `.eyebrow`
  (A9d-06); type check 0 errors, flows 13/13 without retries, a look at 375 and 1440 px.

## Foreign files touched (small exact edits)

- `src/lib/data.ts` (shared-text): `useBooks(on = true)` — a page can skip books.json when it does not need it.
- `src/components/BookmarkButton.tsx` (shared-text): `max-sm:h-11` → `max-sm:h-[46px]` (the button inside the
  bordered pill is then 44 px).
- `src/features/home/Home.tsx` (home-journeys-network), `src/features/explore/ExploreHub.tsx` (explore):
  "Book chapters" reads `manifest.prose?.chapters ?? counts.bookChapters` (three expressions).

Edits by others in my files, kept: kg-catalogs — chapter links of the heat map 6 px apart (`gap-1.5`, A9b-13) in
BookToc.tsx; shared-text — `unwiki` of link code in Chapter.tsx and Prose.tsx; the shell builders — `usePageKeys`,
`--header-h`.

## Done after 06:46

- A12-06: `tail` in proseText.ts, the note in Prose.tsx (nine files exactly).
- A3b-17: reading-plan links. The quotation rule of Prose.tsx measures lines as they read (`unwiki`), as RichText does.
- A10e-01 (index-a's authorship in books.json) seen with real data: a piece by another author shows "By … — not Śrīla
  Prabhupāda's own words." with the corrected tier on the chapter page, and "by …" in the contents.
- A1a-15, A1a-03, A1a-05, A1a-23, A4a-36 (requests above).
- "Start over" on a verse chapter: a save that was already on its way no longer brings the old place back (the race
  behind one flaky run of `1.4-position` on a loaded machine).

## Checks (real tree)

- Type check (shared, `scripts/ops/tsc_status.sh`) after the last save: 0 errors (07:53:43).
- `check_prose.mjs` (all 402 files: every character in a printed block or a declared lead / cut / tail): 0 failures.
- `check_dom.mjs --all` (all 402 chapter pages in a browser against their files; build 07:35): 0 text, 0 id failures,
  0 console errors; the nine tails exact.
- `check_passages.mjs`: 1,145 / 1,145 passages found.
- `node scripts/qa/fidelity/prose.mjs`: PASS (402 files, 786 texts, 0 differences, 11 known source faults).
- Flows (build 07:54, no retries): my nine + `1.4-position`, `11.7-library`, `2.3-drawer-purport`, `2.5-flows`: 13/13;
  `1.4-position` three times more: 3/3.
- Smoke `/read`, `/books` (14 addresses, desktop and phone): 28/28.
- Design rules (`scripts/qa/design_rules.mjs`): no file of mine above the baseline.
- Probes (`probe/note.cjs`, `probe/requests.cjs`): all pass.

## Behaviour tests

`scripts/qa/flows/audit-reader-books.mjs` (10 flows): audit-library-shift (follow-up run), audit-prose-text (now also A12-06's left-out heading and A1a-15's
note), audit-prose-place, audit-continue-reading, audit-chapter-address, audit-chapter-hash, audit-front-matter,
audit-verse-grid-contrast, audit-prose-figures, audit-phone-targets.

## Left (for the coordinator)

- A10c-03, A1a-22, A1a-03: closed in the follow-up run (nothing left).
- Close with the answers in the request files: A1a-05, A1a-23 (reader-verse's findings), A4a-36 (search's),
  A1a-15 (upstream's; the page part is in), A12-06 (prose side done).
- `scripts/qa/fidelity/known.json`: the nine A12-06 entries stand for the page's present handling — change them with it.

## Not checked

- Safari's limit on `history.replaceState` calls (the code tolerates a refused call; not run in Safari).
- Focus of the search box when "Search in this book" opens `/search` (the search page's own behaviour).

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
