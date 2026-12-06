# A3b — globe, places, day, “on this day”, journeys (tracker rows 3.3, 3.4, 3.5, 3.6, 6.3)

S = /tmp/claude-0/s/691897617006/scratchpad/audit · evidence root S/agents/A3b/ · reviewed build http://127.0.0.1:4906
(commit 4274632bd) · second looks on the newest plain build http://127.0.0.1:4933 (c2ee82182) · final state 02:35 UTC, 6 Dec 2026.
Result: 33 findings (2 high, 13 medium, 18 low; five of the low ones are ideas), 5 matrix rows, 7 connection lines.

## (a) What was checked, how, and where the evidence is

- **Breadth** — 24 addresses of the area, 90 loads (1440 / 768 / 375 px touch; dark / light / sepia): title, h1, headings,
  sideways scroll, small targets, small text, layout shift, weights, console. `js/matrix.cjs` → `matrix/matrix.json`,
  `matrix/*.png` (90). No console error, no page error, no failed request, no sideways scroll in any of the 90 loads.
- **Depth**, one script per screen (log beside it, full values in `data/*_run.json`, screenshots in `shots/`, 88 files):
  `js/globe.cjs` (play / pause / step / scrub, keyboard, deep links, Back / Forward, hover, reduced motion, lens, flat map, phone),
  `js/nowebgl.cjs` (Chromium with `--disable-3d-apis`, and with `--disable-gpu --disable-webgl --disable-webgl2`; desktop and phone),
  `js/places.cjs` (tiles and all 112 rows against the records, six sorts, filter, Back, lens, nine place pages, odd slugs),
  `js/day.cjs` (rich, empty, first, last, impossible and non-dates, every kind of link, keys, date field, lens note),
  `js/today.cjs` (clock set to 29 Feb 2028, 1 Jan 2027, 14 Nov 2026 and the real 6 Dec 2026; home block against /today and days.json; strip measured),
  `js/journeys.cjs` (71 cards, groups, bar, progress after reload, reset, odd parameters, one journey walked at 375 px with touch),
  `js/extra.cjs` and `js/lenshome.cjs` (second looks; newest build).
- **Data, read only** — `public/index/{places,days,journey,lectures,letters}.json` against each other (`data/tallies.json`,
  `data/expected.json`); the 71 journeys built with the app's own `src/features/journeys/definitions.ts` under Node
  (`js/journeys_check.mjs`, `js/register.mjs`) → `data/journeys_summary.json`, `data/journeys_stops.json`: 24,171 stops,
  10,819 distinct items, none missing.
- **Code read** — `src/features/timeplace/**`, `src/features/journeys/**`, `src/components/ui.tsx`, `src/lib/refs.ts`, the menu,
  palette and shortcuts, `scripts/build_index.py:1568-1630`, the smoke list and the flows (`scripts/qa/**`), tracker rows.
- **Newest versions** — rows 3.3–3.6 and 6.3 are word for word the same at 4274632bd, c2ee82182 and 1814c1f3c
  (`S/src-new`, `S/docs-r14`). On port 4933 the lens on the globe, on /places, on /today and on the home block, the four list
  links of a place page, and the journey bar on a talk and a letter page were tried again: same behaviour; four findings carry `recheck`.
- **Screenshots** — a selection was looked at by eye, among them every picture of the second looks and those behind the two
  high findings; the others were read through the measured values in the logs.

## (b) Design rules in this area

| Rule | Verdict | One line of evidence |
|---|---|---|
| R1 width | pass | Day page column 1,400 px at 1440 (`day.log`); globe, places, place, today, journeys and journey pages show the same wide column as their landing pages (`matrix/*.desktop.*.png`). |
| R2 colour | pass | Talks teal, letters pink on every tile, chart, strip and row of the area in all three themes; no other use of the two colours seen. |
| R3 / R4 headings, labels | fail (day page, two states) | Day page h2 is hand-made (`DayPage.tsx:180,186`), two upper-case labels are not `.label` (`:198,206`); the unknown-place and “not a date” states have no h1; menu label ≠ h1 on /globe, /places, /journeys. |
| R5 cards | pass (spot check) | Cards of the place, day, today and journey pages use `.card` with p-4 / p-5; not measured card by card. |
| R6 buttons | pass (spot check) | One primary per view (play on the globe, “Start / Continue” on a journey, “Next” in the bar); the bar adds a primary to a talk page that may have its own — not checked on every page type. |
| R7 selected state | pass | Globe / Flat map switch, Talks / Letters tabs, journey group chips and the strip's current day use the accent-soft look. |
| R8 AI notice | n.a. | No AI-extracted text on these pages; journeys are built from the talk, letter, verse and book indexes only. |
| R9 measure | n.a. | No purport or prose chapter on these pages. |
| R10 stat tiles | pass | /places and place pages use the stat tile (number in ink, tone by collection); wording slip “1 recordings” (finding). |
| R11 charts | partly | Place year chart: title, unit, legend, linear, table — pass. /today year strip: bars not linear, tallest clipped at 76 of 96 px — fail. Day strip: title and legend, no scale. Journey “Stops per month”: title and legend; focus on a bar is a tint only. |
| R12 phones | fail in places | /today “Today” button runs off the screen (x 320–394 of 375); /places filter field 88 px wide hides the typed text; 11 px tip on the day page; strip cells 17 px; home block link “All N years” 20 px high; 7 px bar links. Globe controls, journey bar and day header: 44 px and one row — pass. |
| Names | fail | Twelve journey titles “Prabhupāda in …” (rule: always “Śrīla Prabhupāda”); elsewhere the name is written in full, with diacritics as in the data. |

## (c) Accessibility notes

- Skip link, landmarks (one main), visible focus rings on all header and page controls walked with Tab (`*.tab` lines in the logs).
- Globe: the 3D canvas cannot be driven with the keyboard, but the equivalents can — play / step buttons, a slider with
  arrow keys, Home / End and a spoken value, the top-20 list, the flat map, /places. Reduced motion: the globe stands still.
  Without WebGL the flat map appears by itself with a plain sentence; nothing is lost and the 2 MB globe script is not fetched.
- Map: every circle is a tab stop — 112 on /places and /globe (flat), 56 on a place page — before the content (finding).
- Error states without h1 (unknown place, “not a date”); bar labels “1966: 1 talks, 0 letters”; the tab title of /today never names the day.
- Journey chart “Stops per month”: a focused bar is shown by a background tint without a ring (dark theme: rgb(51,39,15) on the card) — visible, but weaker than the ring used elsewhere. The year chart of a place page has no focusable bars; its table gives the same numbers.
- The date field of the day page is a hidden native input behind a 36 px button (desktop) / 44 px (phone); picking a date works; its use with the keyboard alone was not walked.
- Layout shift far above 0.1 (see d) also moves the focus target while a page loads.
- Not tested with a screen reader; names and roles were read from the accessibility properties only.

## (d) Measured figures

- Index: 112 places (all with coordinates), 25 countries; 3,854 talk files = 3,705 recordings (149 second files; 3,704 with a place);
  6,582 letters (6,247 with a place); 3,291 dated days, 12 July 1947 – 15 November 1977, every day exact against the records.
- Travel record: 383 stays, 95 places, 367 legs, 722,108 km; 17 places with records are in no stay; 11 “places” are a country or
  state (22 legs, 34,399 km run to or from such a centre); 11 days whose page names a place other than the stay it counts.
- /globe: counters 95 / 367 / 722,000 km; lens 1973–1975: 53 / 146 / 310,000 km, 1,418 talks · 1,924 letters (old and new build).
- /places: tiles 112 / 25 / 3,704 / 6,247; all 112 rows equal the records; lens: 60 of 112, 21 countries.
- Place map label against tiles: Los Angeles 1,926 / 1,883; New York 433 / 420; Vṛndāvana 1,073 / 1,069; Hyderabad 162 / 161; Tokyo 108 / 107.
- /today: 122 of 366 month-days count more talks than there are recordings; 6 December: 8 years, 8 talks + 13 letters; with the lens 3 years, 4 + 10.
- Journeys: 71 (15 / 12 / 11 / 21 / 12); 412 second-file stops in 38 journeys; largest 1,926 stops (page 282,990 px tall, last stop reachable); two journeys with the same 595 stops; one with 1 stop.
- Layout shift (90 loads): above 0.1 in 79; /globe 0.00–0.68, /places 0.25–0.62, place 0.33–0.63, day 0.14–1.34, /today 0.01–0.70, /journeys 0.25–0.61, journey 0.35–0.68; home 0.04–0.08; error states 0.00–0.06.
- Weight per cold load (uncompressed; the test server does not compress): JSON 3.16–3.78 MB on every page of the area (4.27 MB on one day), home 0.13 MB;
  JS 1.0–1.3 MB, /globe 3.28 MB (globe chunk 1,993,104 B, 549,636 B gzip); requests 24–45; a journey stop with the bar: 15 index files, 3.80 MB.
- Timings were taken under heavy load and are not used.

## (e) Not checked, and why

- WebGL on a real graphics card (only the software renderer was available); frame rate of the globe; speed of any page (machine under load).
- A screen reader; a real phone (375 px touch emulation only); pinch on the map.
- Journey progress carried between devices or accounts (needs sign-in — not allowed); the live site.
- On the newest build: the “Next also marks as read” behaviour and the second-file stops of journeys were not repeated (their
  files are not among the changed ones); the place page and the journeys gallery under a lens were not re-read there (script fault, not retried).
- The second look at /places/arlington on a phone failed on a fault of my own script; the “1 recordings” wording rests on /places/india.
- Not every one of the 71 journeys was walked in the browser: one was walked end to end (11 stops), five were opened, all 71 were checked by script against the index.
- R5 and R6 were spot-checked from screenshots and class lists, not measured.
- Whether the two recordings of 14 and 15 November 1977 are rightly dated and labelled in the source was not judged — the source is read-only; the finding is about the sentence the page builds.

## (f) Five best upgrade ideas (each also saved as an `idea` finding)

1. Globe (3.3): a speed control, day-by-day travel inside a month, and the route drawn in true order with direction.
2. Day page (3.5): bookmark a day, show the key dates of the biography on their day, lead from a day to its questions and to the AI-extracted layer (always under the notice “AI-extracted, pending review”).
3. Journeys (6.3): offer each journey where its subject is shown — place page, year on the timeline, verse page, book page, home “continue” — and make “On this day” a year-long journey.
4. Place pages (3.4) that tell each stay — who was written to, what was spoken, where the journey came from and went — and places grouped by country.
5. “On this day” (3.6) as a daily habit — a morning note for approved readers, a calendar of the year, and the day's reading time.
