# Hand-back — reader-books (Library, book contents, chapter pages, prose chapters)

**Status: in progress (second builder, started 6 Dec 2026 ~05:50 UTC).** Running record — kept current while working,
so a next builder can start from here.

Owns `src/features/reader/{Library,BookToc,Chapter,Prose,routes}.tsx` and the new `src/features/reader/proseText.ts`
(pure text preparation and place helpers of the prose chapters, no React — written by the first builder).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/reader-books` (`build.sh` builds into `dist/`; ports 5308/5309).
Checks there: `check_prose.mjs` (the page's own text preparation over all 402 prose files: every character accounted
for, blocks in file order, heading lines only number/title/rule; `--old orig/Prose.tsx` lists every difference from the
code before this build), `check_dom.mjs --all` (all 402 chapter pages in a real browser against their files),
`place_check.cjs` (addresses #p/#c/#S, typed hash, reload, Back, ← →, offer, redirects).

## Where the first builder stopped (05:36 UTC, usage limit)

- Marked: nothing. In the tree (commit 22a5f58): `proseText.ts` (new) and a rewritten `Prose.tsx`:
  - text preparation: labels of link code as the file writes them (A12-11), the nine short verses of SSR keep their
    first line, a table of the file drawn as a table, the line-break backslash taken off; every block knows its
    paragraph number and character span — checked over all 402 files and all 402 pages (0 failures, 05:33);
  - addresses `#p12`, `#c3456`, `#S03` (the last asked by kg-atlas, A5a-06), the address follows the reading, the
    position store remembers the paragraph ("Continue reading" on /books, "Resume" in a book's contents, an offer on
    a plain visit), ← → turn chapters (A1a-29, prose part);
  - /books counts chapters, other sections and title pages from one function `census` and says what the 402 files are
    (A10c-03, /books part); request to index-a for the same figures in the manifest;
  - /books/BG_FRONT_MATTER leads on to Bhagavad-gītā chapter 1 (A1a-30, prose part);
  - a piece by another author is named as soon as books.json carries `by` / `tier` / `byNote` (A10e-01, index-a).
- It was in the middle of the browser check of the place logic (offer, j/k, redirects, special chapters).

## Judgement of the first builder's change (05:50–06:05)

Sound; kept and finished. `check_prose.mjs` over all 402 files: 0 account / order / heading-line failures, 18 files
differ from the code before this build, each for a reason named in A12-11. `check_dom.mjs --all` (05:53 build): all
402 pages in the browser, 0 text failures, 0 id failures, 0 console errors. `place_check.cjs`: #p / #c / #S, typed
hash, reload, Back, ← →, offer, dismiss, j / k, redirects, special chapters all as intended. Two faults found and fixed:
`/read` listed a prose place as a broken chip (`/read/b:POP/…#v-p25`) — Library.tsx now lists verse chapters only; and
`/books/POP/POY_CH04`, `/books/POP/NOPE` asked for a file that does not exist (404 in the console) — the chapter file is
now asked for at once only when the stem begins with the book's code.

## Findings

| finding | status | note |
|---|---|---|
| A12-11 | fixed (06:00) | proseText.ts / Prose.tsx; checked over all 402 files and pages |

## In progress (06:16)

- Chapter.tsx (A1a-07 address correction + not found, A1a-17 / A1a-29 address follows the reading, hash changes, grouped
  verses, ← →; A9b-09 grid tint capped at 0.5 and numbers in --ink; A1a-22 verse label 44 px on phones; A1a-30
  "Previous: Introduction" on BG_1), BookToc.tsx (A1a-07 /read/bg, Book not found; A1a-22 heat map a picture on
  phones; A1a-30 "Before the chapters"), Library.tsx (A10c-03 card figure, Continue reading) — written, type-check
  clean; being built and checked in the browser (scratch `probe/chapter.cjs`).
- Behaviour tests written: `scripts/qa/flows/audit-reader-books.mjs` (9 flows) — not yet run.

## Left

A10c-03, A9b-09, A1a-07, A1a-17, A1a-22, A1a-30, A1a-29 to check and mark; requests in: A5a-06 (kg-atlas: works,
answer to write), A3b-17 (timeplace-places: waits for `bookJourneySlug` in journeys/definitions.ts).

## Foreign files touched

- `src/lib/data.ts` (shared-text): `useBooks(on = true)` — one line, so a page can skip books.json when it does not
  need it (the Gītā's first chapter and its contents page ask for it; other chapters do not).

## Requests written

- `requests/index-a--reader-books--A10c-03.md` (first builder): one set of prose-book figures in the manifest.

## Not checked
