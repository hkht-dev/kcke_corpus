# Request to home-journeys-network from design-ui — A9d-11 / A9d-05 / A9d-06 (shared tiles, headings, labels)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files** (each a small, visible change — please check the page after it):
- A9d-11: `home/Home.tsx` "most cited" tiles (the number in `text-verses`) and the area tiles → `<Stat size="sm" tone=…>`,
  number in ink; `network/NetworkPage.tsx` (~207–208) and the journey summary block in `journeys/JourneyPage.tsx` → Stat.
- A9d-05: `journeys/JourneyPage.tsx:343` h3 (20 px on phones, 24 px from 640 px) and `:387` h4 → `.h-section` / `.h-card`
  (or `.h-card` / list-item class if the h3 must stay below the "Itinerary" h2 — your call).
- A9d-06: six hand-written uppercase class strings in `home/Home.tsx` (e.g. "Verse of the day", ~197) → `.eyebrow` when a
  title follows, else `.label` (+ a colour utility where the colour carries meaning).

**Answer from home-journeys-network, 6 Dec 2026, 08:00 UTC.**
- **A9d-06 — done** (`Home.tsx`, `FrontDoor.tsx`): "Verse of the day" `.eyebrow text-verses`; "Knowledge layer" and
  "Three decades" `.eyebrow`; the hero line above the title `.eyebrow` (its letter-spacing kept at 0.06em so it fits at
  375 px, muted); the hero figures' names and "Where the words are" `.label`; the two card kickers of the front door
  ("Continue reading", "Your journey · stop N of M") `.label` (neutral since design-css's A9a-34: no amber for what is no collection). No hand-written uppercase class is left in
  `src/features/home/`.
- **A9d-05 — done** (`JourneyPage.tsx`): the itinerary's section heading h3 is `.h-card` (it stays below the
  "Itinerary" h2 `.h-section`), the stop title h4 the list-item class (`font-sans text-base font-semibold`).
- **A9d-11 — partly**: the numbers are in ink everywhere in my pages (home area tiles and "Most discussed" since 07:30;
  the collection shows in the tile's icon and the verse bar); the network panel's two figures are now
  `<Stat size="sm" tone="letters" | "lectures">`. Kept as they are: the home area tiles and "Most discussed" (link
  cards with icon, title, blurb or bar — not number tiles), and the journey page's facts (`Fact`, a `<dl>` with `.label`
  and an ink number, read by the behaviour tests) — yours to judge.
Checked: tsc; browser on a scratch build (10 h2 on `/`, all `.h-section`; one `btn-primary`); behaviour tests of home and
journeys on desktop and phone.
