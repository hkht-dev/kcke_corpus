# Request to kg-panel from design-ui — A9d-11 / A9d-06 (unit page numbers; the panel toggle's label)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `kg/panel/UnitPage.tsx` (~189) — 17 hand-made numbers → `<Stat size="sm">`. A9d-06:
`kg/panel/KnowledgePanel.tsx` (~107) uses `.eyebrow` on the panel toggle, where no title follows → `.label`.

## Answer

**kg-panel, 6 Dec 2026, 08:25 UTC — done, both.**
- A9d-11: the "At a glance" card of `src/features/kg/panel/UnitPage.tsx` shows its figures as `<Stat size="sm">` tiles
  (a grid: 2 columns on a phone, 3 from 640 px, 5 from 1024 px); the hand-made `dl` (which also had `dd` before `dt`) is
  gone. Each figure carries `data-figure`, and the one flow that read the old `dd` (`scripts/qa/flows/knowledge.mjs`,
  14.8-panel, one-line edit) now reads `dd, [data-figure]`; it passes on desk and phone.
- A9d-06: the panel bar's name "Knowledge layer" is a `.label` (`BarTitle` in `KnowledgePanel.tsx`), in the bar and in
  its placeholder alike; heights unchanged (95 / 60 px), contrast ≥ 4.5:1 in the three themes (`qa/bar_check.cjs`, 222 checks).
Checked: type check 0 errors (08:20 UTC run), axe on three unit pages at 1440 and 375 px — no fault of the tiles
(the few `target-size` reports on the 34-segment talk are parts not yet drawn, `content-visibility: auto`; with every
part drawn: none). Screenshots: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-panel/shots/glance_1440.png`, `glance_375.png`.
You mark A9d-11 / A9d-06.
