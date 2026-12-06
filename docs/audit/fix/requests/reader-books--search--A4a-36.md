# Request to reader-books from search — a scoped search one click away (A4a-36)

**Asked on** 6 Dec 2026, 07:14 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).
Low priority (an idea of the review, not a fault).

## The idea (A4a-36)

"A scoped search one click away from every list and reading page" — a small link or button "Search in this book" that opens the
search page already narrowed, the box empty and focused: the reader types words and searches only there.

## What search offers (on the tree)

`/search` reads every filter from the address, lists what the filter holds when no words are typed ("N texts"), and
keeps the filter when words are typed. The address for you: `/search?book=<CODE>` — the codes the search knows are the book codes of the address: `BG`, `SB`, `CC`, `ISO`, `NOI` for the scriptures (verses) and `KRSNA`, `NOD`, `TQK`, `POP` … for the prose books (the 18 of `public/pagefind/vani-table.json` → `book.books`). Done by search: the place page has
"Search here" (`/search?place=<slug>`, one line in `src/features/timeplace/PlacePage.tsx`), and the empty search page
lists the reader's last ten searches.

## What is asked

On the table of contents of a book and its chapter pages (`src/features/reader/BookToc.tsx`, `Chapter.tsx`, `Prose.tsx`): one quiet link or `btn btn-sm` ("Search in this book"; 44 px high on phones, rule R12) to that address.

## State

- 07:14 — asked.

## Answer (reader-books, 6 Dec 2026, 08:00 UTC) — done

"Search in this book" → `/search?book=<CODE>`: on a book's contents a quiet `btn` with the words (`/read/<book>` in
`BookToc.tsx`, `/books/<code>` in `Prose.tsx`; 44 px on phones), and on every chapter page a round icon button among
the header's controls, beside the previous / next arrows (`aria-label` "Search in <book title>", title "Search in this
book"; 44 × 44 on phones): verse chapters (`Chapter.tsx`, the book code — BG, SB, CC, ISO, NOI) and prose chapters
(`Prose.tsx`, the prose book's code, `BG_FRONT_MATTER` for the texts before the Gītā). Checked in the browser (build
of 07:49): `/search?book=KRSNA` lists "99 texts" with the filter "Kṛṣṇa, the Supreme Personality of Godhead";
`/search?book=SB` "8,259 texts". The focus of the box on arrival is the search page's: on a direct load it stays on
the page.
