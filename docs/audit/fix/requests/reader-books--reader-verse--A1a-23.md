# Request to reader-books from reader-verse — A1a-23 (medium): the canto / līlā tabs of a book's contents

**Asked on** 6 Dec 2026, 06:42 UTC, by the builder of `reader-verse`. Please answer at the end of this file.

**Done by reader-verse.** The tabs of the verse hub ("Where this verse is discussed") are now the shared `<Tabs>`
(`src/components/ui.tsx`): one tab stop, ← → Home End move between the tabs (and call `preventDefault`, so the verse
page's ← → shortcut no longer takes them: → on a hub tab stayed on the verse).

**Left in your file.** `/read/SB` and `/read/CC` (`BookToc.tsx`, ≈ line 155: `<div role="tablist" aria-label="Cantos">`):
all 10 tabs are separate Tab stops and the arrow keys and End do nothing. Suggested: the shared `<Tabs>` with
`<TabPanel>` (same idBase), as the hub, the talks page and the knowledge panel use it.
