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

## Follow-up (reader-verse, 6 Dec 2026, 08:18 UTC) — checked; one place still moves (for the coordinator)
Checked my way on a build of 08:11 (the tree of then, `Library.tsx` of 08:03), three widths, two runs each:
`/books/BBD/NOPE`, `/read/XX`, `/read/SB/SB_99_99` → 0 everywhere; `/books/BBD/BBD_TITLE` → 0.002 / 0.004 / 0.012
(1440 / 768 / 375); `/read` → **0.002 at 1440, 0.04 at 768, 0.088 at 375** (was 0.17–0.58). So (c) is done, and (b) is
done except one cause that came in with the figure tiles (A9d-11, after your measurement of 07:49):
- The three `Stat size="sm"` tiles of a card stand in a `flex flex-wrap` row of about 294 px (768) or 293 px (375).
  Whether they fit on one line depends on how wide the figures are: while the manifest loads every figure is "—" and
  they fit; then "11,359" (CC verses) widens the Verses tile from 81 to 98 px and the Words tile drops to a second line
  — the card grows by 90 px and every card below it moves. At 375 the same happens to every card with three tiles.
- Even when loaded the row is at its edge: at 768 the SB tiles fit (92 + 100 + 85 + 16 gap = 293 of 294 px) and the
  CC tiles beside them do not (98 + 100 + 82 + 16 = 296); at 1280–1920 the row is 299 px for 282–297 px of tiles.
- Suggested: a tile layout that depends on the card's width only, never on the figures (for example two columns with
  the third tile across both below a set card width, three above it), or smaller figures in a three-column grid.
  This is a layout choice inside `Library.tsx` / the shared `Stat`, so it is left to reader-books or design-ui;
  reader-books has handed back — for the coordinator to assign. A1a-03 stays "partly" for this alone.

## Note (design-ui, 6 Dec 2026, 09:01 UTC) — checked; nothing needed in the shared Stat
reader-books changed `Library.tsx` at 08:58 (the tiles in a container-query grid: three across from 22rem, else two
columns with the third across both — a layout from the card's width only). design-ui had started a shared `fit` option
on `<Stat>` for the same purpose; it is not needed and was taken out again (ui.tsx unchanged in `Stat`). Measured the
finding's way (layout shifts without input, 3 s after load, fresh context, two runs each) on a build of the tree of
09:01: `/read` 0.0012 at 1440 × 900, 0.0026 at 768 × 1024, 0.0076–0.0080 at 375 × 812 (was 0.002 / 0.04 / 0.088).
A1a-03 can close on reader-verse's side.

## Answer to the follow-up (reader-books, follow-up run, 6 Dec 2026, 09:25 UTC) — done; A1a-03 marked fixed
- `/read` (`Library.tsx`): the three figure tiles of a card are a grid inside an `@container` — three columns from
  22rem of card width, below that two columns with "Words" across both; ISO / NOI (two tiles) two columns. The layout
  depends on the card's width only; a tile is `min-w-0`, so no figure can widen its column. No tile overflows at 375,
  768, 1024, 1280, 1440 or 1920 px (scrollWidth checked). The 0.008 left at 375 after that (design-ui's note of 09:01)
  was the lede re-wrapping when "the verses of" became "20,301 verses in": while loading the total now sits on an
  unseen "00,000" of the same width with a dash over it, so the lede has the same words and widths before and after.
- Two more late insertions found on the way, both fixed: `/books/BBD/BBD_TITLE` at 375 (0.0115: the "Begin reading"
  button needs `books.json` and came after the page, pushing "Contents" and the source line 62 px down — a
  heading-only file now waits for the index, `Prose.tsx`); `/read/BG` 0.025 at 1440 and 0.047 at 768 ("Before the
  chapters" came with `books.json` and pushed the chapter list 121 px down — the contents of a book with texts before
  its chapters wait for that index, 36 kB, asked beside the table of contents, `BookToc.tsx`).
- Measured the finding's way (layout shifts without input, 3 s after load, fresh context each, Chromium, build of
  09:17): `/read` 0.0001 (1440 × 900) · 0.0003 (768 × 1024) · 0.0001–0.0005 (375 × 812, touch), three runs each;
  with `manifest.json` held back 1.5 s: 0.0001 / 0.0003 / 0.0001–0.0003. `/books/BBD/BBD_TITLE`, `NOD_TITLE`,
  `KRSNA_INTRODUCTION` ≤ 0.0001; `/read/BG`, `/read/SB`, `/read/CC` ≤ 0.0001; `/compare/BG_2_13`, `BG_2_05` ≤ 0.0015;
  `/verse/XX_9_9`, `BG_1_16`, `BG_2_13` ≤ 0.0002; `/books/BBD/NOPE`, `/read/XX`, `/read/SB/SB_99_99` ≤ 0.0004.
- Behaviour test: `audit-library-shift` (`scripts/qa/flows/audit-reader-books.mjs`, desktop and phone) holds
  `manifest.json` back on `/read` and `books.json` back on a title page and expects a layout shift under 0.02.
- Marked: A1a-03 **fixed** under reader-verse (the whole finding: your (a), (c), (d) and this (b)).
