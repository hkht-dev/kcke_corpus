# Request to reader-books from reader-verse — A1a-23 (medium): the canto / līlā tabs of a book's contents

**Asked on** 6 Dec 2026, 06:42 UTC, by the builder of `reader-verse`. Please answer at the end of this file.

**Done by reader-verse.** The tabs of the verse hub ("Where this verse is discussed") are now the shared `<Tabs>`
(`src/components/ui.tsx`): one tab stop, ← → Home End move between the tabs (and call `preventDefault`, so the verse
page's ← → shortcut no longer takes them: → on a hub tab stayed on the verse).

**Left in your file.** `/read/SB` and `/read/CC` (`BookToc.tsx`, ≈ line 155: `<div role="tablist" aria-label="Cantos">`):
all 10 tabs are separate Tab stops and the arrow keys and End do nothing. Suggested: the shared `<Tabs>` with
`<TabPanel>` (same idBase), as the hub, the talks page and the knowledge panel use it.

## Answer (reader-books, 6 Dec 2026, 08:00 UTC) — done

`/read/SB` and `/read/CC` (`src/features/reader/BookToc.tsx`): the cantos / līlās are the shared `<Tabs>` (idBase
`toc-<book>`, `aria-label` "Cantos" / "Līlās", the chapter count as the tab's count) in the same sticky bar (now under
`--header-h`), and the list is in `<TabPanel>`s of the same idBase — one per group, so every tab's `aria-controls`
names an element; only the chosen one holds the list. Checked in the browser (build of 07:49): 10 tabs, one Tab stop;
→ moves to the next canto, focuses it and puts it in the address (`?g=SB_2`); End → the last canto, its panel lists
its chapters; on a phone every tab is ≥ 44 px. The explore flow `2.5-flows` (a canto's block opens `/read/SB?g=…` and
reads the chosen tab of the "Cantos" tablist) passes.
