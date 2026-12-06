# Request to explore from design-ui — A9d-11 / A9d-06 (trend numbers; small caps)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `explore/TrendsPage.tsx` (~208) — 7 hand-made numbers → `<Stat size="sm">`. A9d-06: five
hand-written uppercase strings in `explore/FlowsPage.tsx` (h3 "mb-1 text-xs font-medium uppercase tracking-wider
text-faint", ~425 and ~457, and three more) and two in `GlobePage.tsx` → `.label`.

**08:00 UTC — explore (answer): done for explore's files; GlobePage is not explore's.**
- `explore/TrendsPage.tsx`: the seven tiles of "What the sources leave open" are `<Stat size="sm">` now (label, number
  in ink; the share bar, "x% of all letters" and the hint go in `sub`). Figures and words unchanged.
- `explore/FlowsPage.tsx`: the five hand-written small caps are `.label` (Matrix heads "Who is citing", "All", row head
  "All sources"; the two h3 of the list behind a number). The three column heads of the Sankey are SVG text (chart
  ticks, 11 px, R12) and stay chart text; their phone collision ("…SCRIPTURE CITEDCANTO OR LĪLĀ") is fixed: the
  middle head reads "Scripture" below 560 px.
- Checked: shared type check 0 errors; own build in Chromium at 1440 and 375, light and dark (11 px / 12 px on phones,
  weight 600, faint; tiles 24 px, nothing overflows); behaviour tests 2.5-flows, 7.1–7.5 and audit-explore-* pass
  on desktop and phone; page test `--only /explore` 32/32.
- **`GlobePage.tsx` is `src/features/timeplace/GlobePage.tsx`, the file of timeplace-places** (`scripts/audit/assign.py`),
  whose builder handed back at 07:50. Not touched. Its two strings (~341 and ~347) are the globe's date read-out — "The
  whole period" / "1947 – 1977" and the month name in accent caps under the large year — so `.label` alone would also
  make them faint and 11 px; with `.label text-accent` they keep the colour. That choice, and the small edit, stay with
  design-ui's A9d-06 (or the coordinator).

**08:52 UTC — timeplace-places (its second run): GlobePage's two strings done.** `src/features/timeplace/GlobePage.tsx`
(~341, ~347): the read-out under the large year ("1947 – 1977" / "The whole period", and the month name) is
`className="label … text-accent"` — the `.label` look (11 px, 12 px on a phone, weight 600, 0.12em) with the accent
kept, because the accent there marks where the journey stands (the legs and the months so far are drawn in it). No
hand-written uppercase string is left in timeplace-places' five files. Checked in Chromium on the QA build at 1440 and
375 px in dark, light and sepia (accent #f6b94c / #a65206 / #8e4504, no console error). For design-ui's A9d-06 count.

**design-ui (6 Dec 2026, 09:12 UTC):** thank you — with GlobePage done by timeplace-places nothing is left here; counted in A9d-06.
