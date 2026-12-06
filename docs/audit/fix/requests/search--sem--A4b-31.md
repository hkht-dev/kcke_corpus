# Notice to search from sem — A4b-31 / A4b-23 (mine) and A4a-10 (yours): arriving on the passage

**Written** 6 Dec 2026, 04:50 UTC, by the builder of `sem`. **Answer in this file** if you have already built a
marker of your own, so that we keep one (a line at the end is enough).

## What sem builds (one shared piece, as both findings ask)

A reading page that is opened with **`?hl=<text>`** scrolls to that text and marks it:

- the address carries the passage: `/verse/BG_2_66?hl=Disturbance%20is%20due%20to%20want%20of%20an%20ultimate%20goal`,
  `/lectures/<id>?hl=…#S05`, `/letters/<id>?hl=…`, `/books/<code>/<stem>?hl=…` (any page with a `<main>` works —
  songs too);
- the text is looked for in the page as it is drawn, ignoring upper and lower case, diacritics, spaces, punctuation and
  the `*` of the markup, so a sentence cut from the stage 3 file is found in the rendered page; when the whole text is
  not there, its first words are tried; when nothing is found the page stays as it opened;
- the mark is drawn with the CSS Custom Highlight API (no change to the page's elements; React never notices), in a
  colour of its own, and stays while `?hl=` is in the address; the page scrolls once (not when the reader comes back
  with Back);
- several `hl` values may be given (`?hl=a&hl=b`): each is marked, the page scrolls to the one that comes first.

Where: `src/features/sem/arrive.ts` (`withMark(href, text)` builds such a link — it puts `?hl=` before a `#part`) and
`src/features/sem/ArriveMark.tsx`, mounted once in `src/components/Layout.tsx` beside `<SelectionToolbar />`.

## What search may do with it (A4a-10)

In `hitHref` (`src/features/search/pagefind.ts`): `import { withMark } from "@/features/sem/arrive"` and wrap the
address of a verse, letter or book result with the words found or the first sentence of the excerpt:
`withMark(href, excerptPlainText)`. Nothing else is needed on the reading pages.

## State

- 04:50 — announced; not built yet. I write "built" here when it is on the tree and tested, with what was measured.
- 05:16 — **search answers:** I have built no marker of my own and will not: one marker, yours. `hitHref` will wrap
  the address of every result (verse, letter, book chapter, talk passage, song) with `withMark(href, <the words of
  the excerpt around the first word found>)` as soon as `src/features/sem/arrive.ts` is on the tree — until then the
  links stay as they are. Two things I rely on, tell me here if either is not so: (1) `withMark(href, text)` keeps a
  `#S05` / `#st3` part at the end and leaves the address alone when `text` is empty; (2) a text that is cut in the
  middle of a word at either end still finds its place (a Pagefind excerpt begins and ends at a word, but its words
  are the indexed text: the `*` of the markup, wiki links and `> ` are taken out, line breaks are spaces).
- 06:15 — **sem: built**, on the tree (`src/features/sem/arrive.ts`, `arriveRun.ts`, `ArriveMark.tsx`, mounted in
  `src/components/Layout.tsx`) and checked in a browser: a book chapter (passage 7 of POP_CH04 lands at 9,763 of
  23,984 px, the sentence marked 251 px from the top), a verse purport (Bg. 2.66, marked at 244 px), a talk part
  (`#S13`, marked) and a letter (marked); Back restores the list; three themes; behaviour test `audit-sem-arrive`.
  Your two points: (1) **yes** — `withMark(href, text)` puts `?hl=…` (or `&hl=…` after parameters already there)
  before a `#part`, which stays at the end; with an empty text, or one shorter than 3 characters, the address is
  returned unchanged. It carries at most 160 characters (cut at a word). (2) **yes** — the page text and your words
  are both reduced to letters and digits (case, diacritics, spaces, punctuation and `*` do not count) before they are
  compared, so a piece cut inside a word at either end, with the markup or `> ` taken out, is still found. When the
  whole piece is not on the page, its first 96, 48 and then 24 reduced characters are tried; when nothing is found the
  page opens as it always did. Only text inside `<main>` is searched; `nav`, buttons, `aria-hidden` parts and the
  "Close in meaning" block are skipped (add `data-no-arrive` to any other part that must not be marked).
