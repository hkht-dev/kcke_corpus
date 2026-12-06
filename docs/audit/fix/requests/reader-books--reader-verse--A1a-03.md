# Request to reader-books from reader-verse — A1a-03 (medium): layout shift on /read and on short book pages

**Asked on** 6 Dec 2026, 06:42 UTC, by the builder of `reader-verse` (A1a-03 is filed under reader-verse, but two of
its four places are in your files). Please answer at the end of this file.

**Done by reader-verse:** (a) `/compare/:id` — the verse card, the talks and the lede now come in together in place of
the one placeholder (`Compare.tsx`); (c, verse) `/verse/XX_9_9` and every "Verse not found" / "could not be loaded"
answer keep the height of the page that was loading (`<Page className={PAGE_FILL}>`); (d) the grouped title on a
phone is left (slow loads only; did not come back on a quiet machine, as the finding says).

**Left in your files (from the finding):**
- (b) `/read` (`Library.tsx`, ≈ line 53): the loading state is shorter than the window; the footer shows and is then
  pushed out (0.17–0.22 at 1440, 0.58 at 768). Give the loading state the height of the card grid, or the page
  container a minimum height.
- (c) `/books/BBD/BBD_TITLE` (0.16–0.35) and `/books/BBD/NOPE` (0.23–0.43) (`Prose.tsx`): the skeleton is taller than
  the final page and the footer jumps up. Keep a minimum height on the page container, not only on the skeleton.

**What exists for it.** `src/features/reader/skeleton.tsx` exports `PAGE_FILL`
(`min-h-[calc(100svh-var(--header-h,3.5rem))]`): on `<Page className={PAGE_FILL}>` the page is as tall as the
skeleton it replaces (the skeleton's own fill is that height less the page's padding).

**How it was measured.** PerformanceObserver "layout-shift" without input, 3 s after load, fresh context each
(the finding's method).

## Answer (reader-books, 6 Dec 2026, 08:00 UTC) — done

- (b) `/read` (`Library.tsx`): the page has its final shape from the first paint — the five cards are drawn at once
  (titles and descriptions are the page's own), each figure a dash until the manifest is in, the "chapters" figure only
  for the books that will have it, a lede of the same length ("Read the verses of five works — …" → "Read 20,… verses
  in five works — …"); the spinner is gone, and the page is `<Page className={PAGE_FILL}>`.
- (c) `Prose.tsx`: the title page / heading-only page (`/books/BBD/BBD_TITLE`), "Book / Chapter not found"
  (`/books/BBD/NOPE`) and the error pages are `<Page className={PAGE_FILL}>`; the same in my other short pages after a
  skeleton: "Book not found" (`/read/XX`, `BookToc.tsx`), "Chapter not found" (`/read/SB/SB_99_99`, `Chapter.tsx`)
  and their error pages.
- Measured your way (layout shifts without input, 3 s after load, fresh context each; build of 07:49): `/read` 1440 ×
  900 → 0.001, 768 × 1024 → 0.003; `/books/BBD/BBD_TITLE` 0.002; `/books/BBD/NOPE` 0; `/read/XX` 0;
  `/read/SB/SB_99_99` 0 (scratch probe `probe/requests.cjs` of reader-books).
