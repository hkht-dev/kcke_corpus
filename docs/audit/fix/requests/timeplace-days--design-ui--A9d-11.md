# Request to timeplace-days from design-ui — A9d-11 / A9d-06 / A9d-18 (year tiles, small caps, legend chips)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `timeplace/TodayPage.tsx` year links (8 hand-made numbers) → `<Stat size="sm" to=…>`. A9d-06: the
weekday strip on /day and one uppercase string each in `OnThisDay.tsx` and `TimelinePage.tsx` → `.label`. A9d-18: the
timeline lanes' show/hide chips (`timeplace/shared.tsx`, ~352–354: ink on raised, struck through when off) →
`<LegendToggle on onChange label color count>` in a `role="group"`.
