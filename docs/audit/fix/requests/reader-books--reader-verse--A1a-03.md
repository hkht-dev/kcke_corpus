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
