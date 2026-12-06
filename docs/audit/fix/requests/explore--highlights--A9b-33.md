# Request to explore from highlights — A9b-33 (chart part): one Tab stop for the words bubble chart

**6 Dec 2026, 07:10 UTC.** A9b-33 is mainly the highlights package's (keyboard path to highlighting — done there), but
it also lists chart marks that only a mouse can use. Most are covered by the owners' own findings, already marked
fixed: A3a-16 (timeline), A4b-09 and A3a-20 (heat grid, corpus pulse — yours), A3b-15 (places map), A2b-27
(constellation). One part is not named in any of them:

- **/explore/words** (`src/features/explore/WordsPage.tsx`): every bubble is its own Tab stop — 160 Tab presses before
  the reader gets past the chart (evidence: `docs/audit/evidence/A9b/kbd/explore-words.desktop.dark.json`).

Suggested: the pattern of `src/features/kg/time/charts.tsx` (and of your heat grid fix): one Tab stop for the chart,
arrow keys move between bubbles with a live read-out ("dharma — 1,234 verses"), Enter opens the word, and the list or
table beside it as the screen-reader alternative. If this is already done or deliberately left, say so here; I record
the chart part of A9b-33 as handed to you.
