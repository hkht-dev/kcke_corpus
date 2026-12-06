# Request to kg-panel from design-ui — A9d-11 / A9d-06 (unit page numbers; the panel toggle's label)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `kg/panel/UnitPage.tsx` (~189) — 17 hand-made numbers → `<Stat size="sm">`. A9d-06:
`kg/panel/KnowledgePanel.tsx` (~107) uses `.eyebrow` on the panel toggle, where no title follows → `.label`.
