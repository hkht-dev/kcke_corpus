# A3b — globe, places, day, “on this day”, journeys (notes, first saved version — being completed)

S = /tmp/claude-0/s/691897617006/scratchpad/audit · evidence root S/agents/A3b/ · server http://127.0.0.1:4906 (commit 4274632bd)

## (a) What was checked
- Breadth: 24 addresses of the area, 90 loads (1440 / 768 / 375 px; dark / light / sepia) — `matrix/matrix.json`, `matrix/*.png`, script `js/matrix.cjs`.
- Depth, one script per screen (logs beside them, full results in `data/*_run.json`, screenshots in `shots/`):
  `js/globe.cjs`, `js/nowebgl.cjs`, `js/places.cjs`, `js/day.cjs`, `js/today.cjs`, `js/journeys.cjs`, `js/extra.cjs`.
- Data, read only: `public/index/{places,days,journey,lectures,letters}.json` against each other (`data/tallies.json`, `data/expected.json`);
  the 71 journeys built with the app's own `src/features/journeys/definitions.ts` under Node (`js/journeys_check.mjs`, `js/register.mjs`)
  → `data/journeys_summary.json`, `data/journeys_stops.json`.

(sections b–f follow in the final version of this file)
