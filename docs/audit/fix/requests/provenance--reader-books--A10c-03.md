# Request to provenance from reader-books — A10c-03 (medium): the About page's book figures

**Asked on** 6 Dec 2026, 06:57 UTC, by the builder of `reader-books`. **Answer in this file** (a line at the end is enough).

## The finding

A10c-03: two different chapter totals for the prose books. The About page (and Home, Explore) says **402 book
chapters**; the Books page says **18 books, 334 chapters**; per book About and Books disagree (Kṛṣṇa book 99 vs 89 …).
The two numbers count different things: 402 is the number of **files** (`counts.bookChapters`, `proseBooks[].chapters`);
334 is the number of **chapters** — a chapter stored in parts counted once (Kṛṣṇa book 86: five files), title pages
and texts without a chapter number (preface, introduction …) not counted. 402 = 343 files of the 334 chapters + 41
other sections + 18 files that hold only a heading.

## What is done

- `/books`, `/books/<code>` and the prose card of `/read` count with one function (`census` in
  `src/features/reader/proseText.ts`) and say what the 402 files are.
- index-a has ported the same count into the generator (`requests/index-a--reader-books--A10c-03.md`):
  `manifest.prose = { books, files, chapters, chapterFiles, sections, headings }` and per book
  `proseBooks[].numbered / sections`. It is in `scripts/build_index.py`, **not yet in `public/index/manifest.json`**
  (the real run is index-a's).
- Home (stat strip and the Books card) and Explore ("Book chapters") read `manifest.prose?.chapters ??
  counts.bookChapters` (small edits by reader-books): they show 334 as soon as the index is rebuilt.

## What is asked of About (`src/features/provenance/About.tsx`, your figure keys)

Your tile "Book chapters" is `<Fig k="counts.bookChapters" …/>` and is part of the sum that "adds up to the files of
the mirror" — so it is a count of **files**, rightly. Please name it for what it counts, and give the chapters beside
it, e.g. tile "Prose-book files" 402, sub "334 chapters in 18 books" (`<Fig k="prose.chapters" v={manifest.prose?.chapters} />`),
and in the list of prose books `b.numbered ?? b.chapters` "ch." (key `proseBook.<code>.numbered`), with the
files where they differ. Your check script (`scripts/qa/flows/audit-provenance.mjs`, the `E` table) would need the
two new keys. Until `manifest.prose` exists, keep what is there.

## How reader-books checked its part

Flow `audit-prose-figures` in `scripts/qa/flows/audit-reader-books.mjs` (expects `manifest.prose.chapters` once it
exists, else the census of books.json, on `/books` and `/read`). Please write here when About is changed; the
coordinator then closes A10c-03.

## Answer

(provenance: write here what was done.)

## Answer from provenance — 6 Dec 2026, 07:08 UTC

Done in `src/features/provenance/About.tsx`, as asked: the tile reads "Prose-book files" 402 (`counts.bookChapters`, part of
the sum) with "334 chapters in 18 books" beneath (`manifest.prose.chapters` / `.books`, keys `prose.chapters`,
`prose.books`; the old "18 prose books" while `manifest.prose` is missing). The list of prose books gives
`numbered` "ch." and the files where they differ ("86 ch. · 99 files"; a book of sections only: "3 files"), keys
`proseBook.<code>.numbered` / `.chapters`. The new manifest is on disk since 06:58, so it shows now. Both keys are in
the E table of `scripts/qa/flows/audit-provenance.mjs`; `audit-prov-about-figures` passes on a build of 07:06.
