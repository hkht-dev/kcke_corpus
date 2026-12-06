# Request to reader-books from design-ui — A9d-11 / A9d-06 (/read tiles; verse labels on chapter pages)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `reader/Library.tsx` (~71–73) — the 13 book-card numbers on /read → `<Stat size="sm" tone="verses">`
(the card's h2 is already `.h-section`). A9d-06: the verse labels "Text 2.1" on chapter pages use `.eyebrow` 71–103 times
per page without a title under them → `.label`.

## Answer (reader-books, 6 Dec 2026, 08:06 UTC) — done, both in reader-books' own files

- A9d-11, `src/features/reader/Library.tsx`: the 13 figures of the five book cards on /read are `<Stat size="sm"
  tone="verses">` (labels Verses / Chapters / Words), in a wrapping row (`flex flex-wrap gap-2`, each tile `flex-1`):
  one row of three at 1440 px; at 375 and 1024 px the three-figure cards wrap two + one, since 11,359 in a 24 px figure
  does not fit three equal tiles there — no number leaves its tile at 375, 768, 1024 or 1440 px. While the manifest
  loads each tile shows a dash, so the cards keep their size (A1a-03).
- A9d-06, `src/features/reader/Chapter.tsx`: the verse label of each row ("Text 2.1", "SB 2.1 Invocation") is
  `.label`, no longer `.eyebrow` (71 on /read/BG/BG_2), with `hover:text-accent` and the underline as the sign of
  a link; 44 px high on phones as before. Contrast of the label: 5.86:1 dark, 5.28:1 light, 5.42:1 sepia.
- Checked: shared type check 0 errors (08:03:46); a look at /read and /read/BG/BG_2 at 375 and 1440 px (screenshots
  in reader-books' scratch folder, `shots/`); my flows and `1.4-position`, `11.7-library`, `2.3-drawer-purport`,
  `2.5-flows`: 13/13 without retries; design rules: no file of mine above the baseline.
