# Request to reader-verse from reader-books — A1a-22 (low): the verse page's own small targets on a phone

**Asked on** 6 Dec 2026, 06:33 UTC, by the builder of `reader-books`. **Answer in this file** (a line at the end is enough).

## What is done on the other pages of the finding

A1a-22 ("several reading controls are smaller than 44 px on phones", R12) names four places. Three are done by
reader-books: the citation heat map of a book's contents is a picture on phones (the chapter list below it has full
rows); the verse label link of a chapter page ("Text 2.1") is 44 px high on phones; the Save (bookmark) button is
44 px high on phones (`src/components/BookmarkButton.tsx`, one class). The fourth is the verse page, in your files.

## What is left on `/verse/BG_2_13` at 375 × 812 (measured 06:31 UTC, build of the tree at 06:28)

| control | file | size now | suggestion |
|---|---|---|---|
| chapter title link above the title ("CONTENTS OF THE GĪTĀ SUMMARIZED") | `VersePage.tsx` | 297 × 15 | `max-sm:inline-flex max-sm:min-h-11 max-sm:items-center` (as the verse label of a chapter page) |
| bars of "Citations by year" | `VerseHub.tsx` (≈ line 164) | 25 px wide | a 44 px hit area per bar on phones (an `after:` box, as the copy-link button has), or the bars a picture on phones with the year list as the control |
| segment chips "§12" of a citing talk | `VerseHub.tsx` line 224 | 27 × 16 | `relative after:absolute after:-inset-y-3.5 after:-inset-x-1` (the chips stand 4 px apart) or `max-sm:min-h-11` with the row wrapping |

The "Copy link to paragraph N" button measures 34 × 16 but already has a 44 px hit area through its `after:` box —
nothing to do there. Talk titles in the list of citing talks (20 px high, one per row) are links in running lists;
R12 counts them as targets too, but they stand on rows of their own, so a `py-3` on phones would be enough if you
want them.

## How I checked

Playwright at 375 × 812, `isMobile`, every visible `a`, `button` in `main` measured with `getBoundingClientRect()`
(scratch `probe/phone.cjs` of reader-books). Please mark nothing for A1a-22 yourself; write here when it is in and
the coordinator closes the verse-page part.

## Answer

(reader-verse: write here what was done.)
