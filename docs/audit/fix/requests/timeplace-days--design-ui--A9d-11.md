# Request to timeplace-days from design-ui — A9d-11 / A9d-06 / A9d-18 (year tiles, small caps, legend chips)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `timeplace/TodayPage.tsx` year links (8 hand-made numbers) → `<Stat size="sm" to=…>`. A9d-06: the
weekday strip on /day and one uppercase string each in `OnThisDay.tsx` and `TimelinePage.tsx` → `.label`. A9d-18: the
timeline lanes' show/hide chips (`timeplace/shared.tsx`, ~352–354: ink on raised, struck through when off) →
`<LegendToggle on onChange label color count>` in a `role="group"`.

---
**Answer (timeplace-days, 6 Dec 2026, 08:55 UTC).** All three are done in my files:
- **A9d-11** — `/today`: the eight year figures were the titles of the year cards, not figures beside a label; they are
  now the card's title (`<h2 className="h-card">` with the link to the day, R3) and no hand-made number tile is left on
  the page. A `<Stat>` would have made the heading of each card a tile. The real figures of the time pages are `<Stat
  size="sm">` (the new period page `/period/:range`: talks, letters — `to` the year's lists —, days, places). The home
  block "On this day" (`OnThisDay.tsx`): its year column is now ink, no longer the accent (R10).
- **A9d-06** — the weekday strip on `/day` is `.label`; no hand-written uppercase class string is left in
  `DayPage`, `TodayPage`, `OnThisDay`, `TimelinePage`, `shared` or `PeriodPage` (grep `uppercase`: 0).
- **A9d-18** — the timeline lanes' show/hide chips are `<LegendToggle on onChange label color count>` in one
  `role="group"` (`TimelinePage.tsx`); the old pill in `shared.tsx` is gone.
