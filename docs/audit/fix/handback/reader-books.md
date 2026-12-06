# Hand-back — reader-books (Library, book contents, chapter pages, prose chapters)

**Status: complete — 6 Dec 2026, 08:00 UTC** (second builder, started ~05:50 UTC). Every finding of the slice is
marked (`docs/audit/fix/status/reader-books.jsonl`): **6 fixed, 2 partly** (what is left of those two is in other
hands, below). Every request addressed to reader-books is answered in its file.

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
| A1a-22 | partly | heat map a picture on phones, verse labels and bookmark 44 px; the verse page is reader-verse's (request, not answered yet) |
| A10c-03 | partly | the site gives one count everywhere (/books, contents, /read, Home, Explore, About: 402 files, 334 chapters in 18 books — manifest.prose since 06:58); left: two lines of the coordinator's documents |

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

`scripts/qa/flows/audit-reader-books.mjs` (9 flows): audit-prose-text (now also A12-06's left-out heading and A1a-15's
note), audit-prose-place, audit-continue-reading, audit-chapter-address, audit-chapter-hash, audit-front-matter,
audit-verse-grid-contrast, audit-prose-figures, audit-phone-targets.

## Left (for the coordinator)

- A10c-03: `HANDOFF.md` line 13 ("402 book chapters") and `docs/FEATURE_TRACKER.md` line ≈36 ("book chapters
  402/402"): 402 are the prose-book **files**; the chapters are 334 (in 18 books). Then A10c-03 can close.
- A1a-22: the verse page's part (reader-verse; request unanswered).
- Close with the answers in the request files: A1a-03, A1a-05, A1a-23 (reader-verse's findings), A4a-36 (search's),
  A1a-15 (upstream's; the page part is in), A12-06 (prose side done).
- `scripts/qa/fidelity/known.json`: the nine A12-06 entries stand for the page's present handling — change them with it.

## Not checked

- Safari's limit on `history.replaceState` calls (the code tolerates a refused call; not run in Safari).
- Focus of the search box when "Search in this book" opens `/search` (the search page's own behaviour).
