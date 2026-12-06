# Hand-back — reader-books (Library, book contents, chapter pages, prose chapters)

**Status: in progress — final checks (second builder, started 6 Dec 2026 ~05:50 UTC).** Running record, kept current;
a next builder can start from here.

Owns `src/features/reader/{Library,BookToc,Chapter,Prose,routes}.tsx` and `src/features/reader/proseText.ts` (pure text
preparation and place helpers of the prose chapters, no React — written by the first builder, finished here).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/reader-books`. The tree did not build from 06:14 (half-edited
files of other builders: `me/Tracker.tsx` → `sync.ts`, `search/SearchPage.tsx` → `pagefind.ts`), so the checks ran on a
**copy of the tree** in `snap/`: `sync_snap.sh` copies `src/` and, only where such a pair still disagrees, takes the
importing file from the last save in which the two agree; `build_snap.sh` builds it into `dist/`, served on port 5308.
Program checks there: `check_prose.mjs` (the page's own text preparation over all 402 prose files: every character
accounted for, blocks in file order, heading lines only number/title/rule, the left-out tails), `check_dom.mjs --all`
(all 402 chapter pages in a browser against their files), `check_passages.mjs` (#S<n> of every passage),
`quote_check.mjs`, `key_check.mjs`, `census_check.mjs`; browser probes in `probe/`.

## Where the first builder stopped (05:36 UTC, usage limit)

Nothing marked. In the tree (commit 22a5f58): `proseText.ts` (new) and a rewritten `Prose.tsx` — labels of link code
as the file writes them, the nine short verses of SSR keep their first line, a table drawn as a table, the line-break
backslash off, every block with its paragraph number and span; addresses `#p12`, `#c3456`, `#S03`, the address follows
the reading, the place remembered and offered, ← → turn chapters; /books figures from one `census`; front matter of
the Gītā leads on to chapter 1; authorship shown once books.json carries `by`. It was in the middle of the browser
check of the place logic.

## Judgement of the first builder's change

Sound; kept and finished. `check_prose.mjs` over all 402 files: 0 account / order / heading-line failures; each
difference from the code before this build has a reason named in A12-11. `check_dom.mjs --all` (05:53 build): all 402
pages, 0 text failures, 0 id failures, 0 console errors. Two faults found and fixed: `/read` listed a prose place as a
broken chip (Library.tsx now lists verse chapters only), and `/books/POP/POY_CH04` asked for a file that does not exist
(the file is now asked for at once only when the stem begins with the book's code).

## Findings

| finding | status | note |
|---|---|---|
| A12-11 | fixed | proseText.ts / Prose.tsx; all 402 files by program and all 402 pages in the browser |
| A1a-07 | fixed | wrong book / letter case / unpadded number put right; "Chapter not found", "Book not found" |
| A1a-17 | fixed | address follows the reading; typed hash; grid jump; grouped verse; no stale write over a new address |
| A1a-29 | fixed | one way through a book: address, memory, offer, ← → on verse and prose chapters |
| A1a-30 | fixed | "Before the chapters" on /read/BG; BG_1 Previous = Introduction; front matter leads on |
| A9b-09 | fixed | grid tint capped at 0.5, numbers in --ink: ≥ 4.92:1 in all three themes |
| A1a-22 | partly | heat map a picture on phones, verse labels and bookmark 44 px; verse page left to reader-verse (request) |
| A10c-03 | partly | /books, contents, /read, Home, Explore on one count; left: index rebuild (index-a), About (provenance, request) |

## Requests

Written:
- `requests/index-a--reader-books--A10c-03.md` (first builder) — ported into the generator by index-a, not yet run.
- `requests/reader-verse--reader-books--A1a-22.md` — the verse page's small targets.
- `requests/provenance--reader-books--A10c-03.md` — About's tile counts files; label it, give chapters beside it.

Received and answered (answer at the end of each file):
- `reader-books--kg-atlas--A5a-06.md` — done: `#S<n>` read and marked (1,145 passages checked; all found).
- `reader-books--timeplace-places--A3b-17.md` — done: a book's contents offer its reading plan (`bookJourneySlug`,
  `scripturePlanSlug` of journeys/definitions.ts): /books/<code>, /read/BG, /read/ISO/ISO, /read/NOI/NOI.
- `reader-books--shared-build--A12-06.md` — done: a last paragraph that is only another chapter's heading is left out
  and said under the text (exactly the nine files BBD_CH01–04, EKC_CH01–05).
- `reader-books--upstream--A1a-15.md` — waits: `public/index/source_notes.json` and `useSourceNotes()` do not exist
  yet; the three lines it needs in Prose.tsx are written in the answer.

## Foreign files touched (small exact edits)

- `src/lib/data.ts` (shared-text): `useBooks(on = true)` — a page can skip books.json when it does not need it.
- `src/components/BookmarkButton.tsx` (shared-text): `max-sm:h-11` → `max-sm:h-[46px]` (the button inside the
  bordered pill is then 44 px).
- `src/features/home/Home.tsx` (home-journeys-network), `src/features/explore/ExploreHub.tsx` (explore):
  "Book chapters" reads `manifest.prose?.chapters ?? counts.bookChapters` (three expressions).

## Done after 06:46 (checked on the 07:02 build of the real tree, which builds again)

- A12-06 (shared-build's request): the nine files that end with the next chapter's heading — `tail` in proseText.ts,
  the note in Prose.tsx; check_prose 0 failures, exactly the nine files.
- A3b-17 (timeplace-places' request): reading-plan links on /books/<code>, /read/BG, /read/ISO/ISO, /read/NOI/NOI.
- Quotation rule of Prose.tsx measures lines as they read (`unwiki`), as RichText does: 0 of 9,856 paragraphs change.
- `check_dom.mjs` now reads the file's link code with the app's own reader (`unwiki`, line by line): its old
  normalisation took a "]]" off the page text, which the page rightly shows once ("[Cc. Ādi 17.31]]" in SSR, the
  closing bracket of an outer bracket — shared-text's rule); that was the one difference of the 06:51 run.

## Behaviour tests

`scripts/qa/flows/audit-reader-books.mjs` (9 flows): audit-prose-text, audit-prose-place, audit-continue-reading,
audit-chapter-address, audit-chapter-hash, audit-front-matter, audit-verse-grid-contrast, audit-prose-figures,
audit-phone-targets. Run with the existing 1.4-position, 11.7-library, 2.3-drawer-purport: 12/12 pass (06:46 build).

## Left (for the coordinator)

- After index-a's real run: check Home and Explore show 334 book chapters; A10c-03 closes when provenance has
  changed About (request above). If books.json then carries `by` / `tier` / `byNote` (A10e-01, index-a), the chapter
  page names the author and shows the corrected tier, and the book's contents show "by …" — written, not yet seen
  with real data (books.json still from 18:56 yesterday).
- A1a-15 note once `source_notes.json` and `useSourceNotes()` exist (answer in its request file).
- A1a-22 verse-page part (reader-verse).

## Not checked

- The authorship display (A10e-01) with real data: books.json has no `by` yet.
- Safari's limit on `history.replaceState` calls (the code tolerates a refused call; not run in Safari).
