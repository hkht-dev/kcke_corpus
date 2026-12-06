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

## Findings

(Filled in as each is closed; the status line of each is in the status file written by `scripts/audit/mark.py`.)

## In progress

- 05:50 — judging the first builder's change; rebuilding and re-running its checks.

## Left

A12-11, A10c-03, A9b-09, A1a-07, A1a-17, A1a-22, A1a-30, A1a-29; requests in: A5a-06 (kg-atlas), A3b-17
(timeplace-places).

## Foreign files touched

(none yet by this builder)

## Requests written

- `requests/index-a--reader-books--A10c-03.md` (first builder): one set of prose-book figures in the manifest.

## Not checked
