# Hand-back — home-journeys-network (home page, guided journeys, people network)

**State: done — 6 Dec 2026, 08:10 UTC; follow-up run 08:57–09:30 UTC (see "Follow-up run" below)** (second builder, from ~05:50 UTC; the first builder was stopped at 05:36 UTC by
a usage limit, its edits are in commit 22a5f58 and were judged and finished here). The status lines
(`python3 scripts/audit/slice.py home-journeys-network`) are the truth for each finding; this file says how.

**20 findings: 17 fixed, 2 partly (A3b-29, A9a-33), 1 deferred with a plan (A10a-23).**

## Follow-up run (6 Dec 2026, 08:57–09:30 UTC)

- **framer-motion off the home page (shell-header's A9c-09 follow-up).** `Home.tsx` and `FrontDoor.tsx` import no
  framer-motion; new `src/features/home/reveal.tsx` — `Reveal` (fade + 14 px rise the first time a block comes into view,
  IntersectionObserver 60 px inside the bottom edge; the hidden start behind `motion-safe:`, so reduced motion never hides
  or moves anything) and `useCountUp` (hero figures count up by requestAnimationFrame, written at once with reduced
  motion). Hero entrance: index.css `.rise-in` with per-element delays; tile lift `motion-safe:hover:-translate-y-1`.
  Also framer-free now: `GalleryPage.tsx` (Reveal), `JourneyPage.tsx` (progress ring `starting:scale-[0.86]` spring in CSS,
  "Journey complete" `.rise-in`), and timeplace-days' `OnThisDay.tsx` (3-line Edit, note written) — the last framer import
  the home page fetched. Checked on a scratch build: `Site-*.js`/`index-*.js` import no framer chunk, no modulepreload of
  one; Playwright: `/`, `/letters`, `/people/network` fetch no framer chunk (1360 and 375 px); `/journeys` only MiniMap's
  0.2 KB `use-reduced-motion`; with reduced motion only `shell/motion.ts` fetches the library (by design); 0 blocks hidden
  before scrolling and the figures final at once with reduced motion; with motion all blocks shown after scrolling.
  Entry chunk `Site-*.js` 54.6 KB gzip. (index.css's comment on `.rise-in` still names only the sign-in page — design-css's
  file, cosmetic.)
- **`?at=<yyyy-mm-dd>` on a journey page — built by timeplace-places (08:52 UTC) in my `JourneyPage.tsx`; reviewed and
  kept** (`stopAt`, the arrival rule by navigation type, the `at` mark on `StopRow`); its flows `audit-journey-at` and
  `audit-journey-at-start` pass on my build, desktop and phone (the record below is corrected).
- **"Written to together" (index-b's A2b-33 request).** `network/lib.ts`: `PeopleNet.letterLinks?`, `letterNet`,
  `sharedLetters`; `NetworkPage.tsx`: "Lines join people who: spoke together · were written to together" (`?by=letters`,
  own threshold 2+ letters), the whole view follows the kind; the tie panel lists the letters addressed to both. Ties are
  counted on the page from letters.json (so a tie is as heavy as its list); the generated `letterLinks` stands in only if
  letters.json fails. Today: 244 ties among 523 people, Gurudāsa–Yamunā 19. New flow `4.3-network-letters`.
- **A9a-33, more of the returning reader's row** (still `partly`): a card "Today's reading: N of M minutes" against the
  daily goal (useTime, link to My Atlas) and "Also continue" — the last text of each kind (scripture, book, talk, letter,
  song) from this browser's reading record, at its resume point, without the one "Continue reading" offers. Left: "what
  is new since the last visit" — needs a new browser key that "Delete my data" must also clear (DEVICE_TRACES in
  `features/me/store.ts`, gate file `access.ts`: me-data / gate-client). New flow `11.8-home-returning-row`.
- **A9c-03 (design-css)**: the `<VaniWatermark>` was already in `Home.tsx`; checked: `/` fetches no Noto Serif Devanagari
  600 file.
- Checks of this run: tsc clean for my files and `timeplace/OnThisDay.tsx` (shared check of 09:22 UTC); behaviour tests on
  scratch builds of 09:03–09:21 UTC — all 19 of my flows plus timeplace-places' two `?at=` flows: desktop 19/19, phone
  17/17 (2 desktop-only); after the network and front-door changes: network flows 6/6 desktop and 5/5 phone (one skip:
  desktop-only), home flows 7/7 desktop and 7/7 phone.
- Requests answered in this run: shell-header A9c-09 (done), timeplace-places A3b-17 (reviewed, kept), index-b A2b-33
  (built), design-css A9c-03 (in). Written: `timeplace-days--home-journeys-network--A9c-09.md` (note, nothing to do).

## What is fixed

| finding | what was done | how it was checked |
|---|---|---|
| A3b-03 | every journey holds a recording once (a second file of a recording is left out, said in the note) | program over all 70 journeys against lectures.json/letters.json; flow 6.3-journey-once |
| A3b-04 | the place journeys are "Śrīla Prabhupāda in <place>" | browser; flow 6.3-journey-names |
| A3b-11 | "The final year" = the last twelve months of the record; book plans need three chapters | program over all journeys; browser |
| A3b-25 | the journey bar: "Next" does not mark a stop read; the bar only on its own stop | browser script; flows 6.3-journey-bar/-focus |
| A2b-15, A2b-16, A2b-27, A2b-29 | network: one name "Network"; the view in the address (`?p=&w=&from=&to=&sort=`); every person reachable by keyboard (list under the graph, focus kept in the panel); names on a phone wrap, never cut (also with wider text spacing) | browser 1360/375 px, keyboard walk; flows 4.3-network-address/-list/-tie/-names; talks-ui's `trunc.cjs` (0 cut with the WCAG 1.4.12 spacing) |
| A4b-32 | constellation labels tell items apart and do not overlap | screenshots before/after |
| A2b-36 | person page ↔ network: `/people/network?p=<slug>` ("See in the network" on the person page); the person page lists the people most often in the same talks (`network/Partners.tsx`, each recording once), each count opening the network on the two of them, with the talks behind the tie | flow 4.3-person-partners (count on the person page = talks listed in the network's tie panel, e.g. Hari-śauri/Satsvarūpa 59) |
| A4a-03 | "Surprise me" draws from all five collections — a verse, a talk, a letter, a book chapter, a song — each text as likely as any other (kind in proportion to its files; a second file of a recording, a heading-only page, a song printed twice are drawn again); five "one of a kind" buttons | `draw.cjs` (12 draws of "Surprise me": verses 6, letters 4, a song, a chapter; each of the five buttons opened a text of its kind, none "not found"); flow 6.2-home-surprise |
| A9a-16 | index failing: one alert line under the hero with "Try again" (figures come back), the verse of the day says it could not be chosen (ErrorState with retry) | flow 11.8-home-index-fails (index requests made to fail, then allowed) |
| A9a-21 | twelve tiles incl. Songs and Journeys; an "Also" row: Places, Network, Constellation, Śloka index, Search page, Search by meaning, My Atlas; heading without a number | flow 11.8-home-ways-in |
| A9b-26 | the hero constellation comes to rest after ~5.7 s (drift 4.5 s + 1.2 s ease); the globe's turning stops after 5 s (`Globe3D.tsx`, timer, owner told) | flow 10.3-home-rest (0 % pixel change in 1.5 s, 8 s after opening, motion allowed); globe: rotation seen to decay and stop (software WebGL), 0 % with reduced motion |
| A9d-03 | collection colours only for collections, and no amber for what is no collection (design-css's ruling, A9a-34): Surprise error line `text-danger`, provenance shield `text-muted`, six non-collection tiles and the words bar's fallback a neutral tone, Q&A in the talks colour, front-door icons neutral (Home, FrontDoor); What's new: the strike-through of removed files `decoration-danger/50` ×2; About D1 tier `text-muted` (ShareCard was fixed by its owner) | grep; browser |
| A9d-08 | one primary button on the home page ("Surprise me"; "Read with purport" a plain `btn`); every home h2 `.h-section`, "Start here" with `.eyebrow`/`.h-card`, "Also" a `.label`; the figures of the tiles and of "Most discussed" in ink (R10), the collection shown by the icon/bar | flow 6.2-home-verse-of-the-day; browser: 10 h2 on `/`, all `.h-section` at 24 px; one `btn-primary` ("Surprise me"); the 12 tile figures in the ink colour |
| A4a-19 | verse of the day from every verse cited at least once (citecounts.json: 2,313 — BG 551, SB 977, CC 764, ISO 16, NOI 5), each once in a scattered cycle (step coprime with the count); the card says how it is chosen; its text follows the reading size | flow 6.2-home-verse-of-the-day; browser: reading size 1 → 1.4 gives 24→33.6 / 16→22.4 / 20→28 px |

Also done for other packages' findings (their requests): A10c-13 (index-b) — "Talks" on the home page is
`figures.talks` (3,705 recordings), falling back to "Talk files"/"transcript files" with an older index; A9a-06 (songs)
— the verse of the day follows the reading size, hero line 12 px; A9d-25/A9d-22 (kg-atlas) — journey strips: ≥5 filled
bars that differ, unit and highest value on screen, colour key (67 strips of 70 remain); A3b-17 (talks-ui) — the gallery
honours `/journeys#<group>` on arrival; A3b-17 (timeplace-places) — exported lookups `yearJourneySlug`,
`verseJourneySlug`, `bookJourneySlug`, `scripturePlanSlug` next to `placeJourneys`; A9b-23 (talks-ui, WCAG 1.4.12) —
names, titles and blurbs on /journeys, /people/network and /constellation wrap instead of being cut, the strips' axis
ends of a reading plan read "Day 1 … Day 18", the home hero's search line wraps (0 cut texts with the spacing);
A9d-05/A9d-06 (design-ui) — journey page h3 `.h-card`, stop titles the list-item class, no hand-written uppercase
label left on the home page (`.eyebrow`/`.label`); A9d-11 (design-ui, partly) — numbers in ink, the network panel's two
figures `<Stat size="sm">` (home link cards and the journey page's facts kept); A9c-09 (shell-header) — `JourneyBar.tsx`
without framer-motion (CSS `starting:` entry, CSS dwell ring); A9a-34 (design-css) — the neutral tone above.

## What is not done, and why

- **A9a-33 (partly)** — done: "Start here" for a first visit (three journeys + "How the library is organised"); for a
  returning reader "Continue reading" (last text) and the next stop of the journey last walked. Left: "continue each
  kind of reading", "today's goal", "what is new since the last visit" — they need a per-kind reading history and a
  last-visit time (me-data/me-page stores); plan: a row of up to four cards fed by those stores, new-since from
  changelog.json against a `vani-last-visit` time.
- **A3b-29 (partly)** — done: a journey page links back to its subject (place, year/timeline, verse, book contents,
  classes in the talks list, occasion of one kind; "Before America" and the occasions of several kinds have no one page); the home page has a Journeys tile and the reader's next stop; the
  lookups for other pages are exported (place page uses `placeJourneys`; talks list links the occasions). Left: "On this
  day" as a year-long journey — plan: a journey `on-this-day` with 366 sections (one per calendar day, its talks and
  letters across the years), opened at today's section from the home "On this day" block; and the links from the
  timeline, verse, book pages and the palette (their owners; requests from timeplace-places point to the lookups).
- **A10a-23 (deferred)** — plan: generalise `JourneyBar` into a list bar fed by the address (`?list=<kind>:<key>&i=<n>`)
  for a person's letters and a place first (lists rebuilt from the indexes), then search results and the Q&A list (the
  list kept in sessionStorage), then "other classes on this verse"; the list pages add the parameter to their links.
- timeplace-places' A3b-30 wish (`?at=<yyyy-mm-dd>` on a journey page) — built by timeplace-places in my `JourneyPage.tsx`
  (08:52 UTC), reviewed and kept (follow-up run).

## Foreign files touched (small exact Edits; owners told)

- `src/components/shell/nav.ts` — A2b-15 (builder 1): menu name "Network".
- `scripts/qa/flows/discover.mjs` — A3b-25 (builder 1).
- `src/features/letters/PersonPage.tsx` — A2b-36: import and `<NetworkPartners …/>` under the "on the maps" nav;
  builder 1: "See in the network" → `/people/network?p=<slug>` (letters-people's request file answered).
- `src/features/provenance/WhatsNew.tsx`, `src/features/provenance/About.tsx` — A9d-03 colours (note to provenance,
  answered "kept").
- `src/features/timeplace/Globe3D.tsx` — A9b-26: the `settle` timer, 2 lines (note to timeplace-places, answered "kept").
- `src/features/timeplace/OnThisDay.tsx` — A9c-09 (follow-up run): framer-motion import out, `motion.li` → `li.rise-in`
  (3 lines; note `timeplace-days--home-journeys-network--A9c-09.md`).

## Edits by other packages in my files (all kept)

`journeys/definitions.ts`: `export const OCCASIONS` (talks-ui), `placeJourneySlug`/`topPlaces`/`placeJourneys`
(timeplace-places); `journeys/GalleryPage.tsx`: heading "Journeys" (timeplace-places, A3b-24); `network/lib.ts`:
`export const NODE_MIN_ITEMS` (letters-people, A10b-06); `network/NetworkPage.tsx`: year sliders `h-6` (kg-catalogs,
A9b-13).

## Requests

- Written: `index-b--home-journeys-network--A3b-03.md` (built by index-b, 07:01); `provenance--home-journeys-network--A9d-03.md`
  and `timeplace-places--home-journeys-network--A9b-26.md` (notes; both answered "kept").
- Answered (to me): index-b A10c-13; kg-atlas A9d-25; songs A9a-06; talks-ui A3b-17 ("built", option 1) and A9b-23 (done);
  design-ui A9d-11/A9d-05/A9d-06 (05 and 06 done, 11 partly); shell-header A9c-09 (JourneyBar done; Home/FrontDoor optional, not done);
  design-css A9a-34 (in);
  timeplace-places A3b-17 (lookups; `?at=` built later by timeplace-places, kept) and A3b-24 (kept); letters-people A10b-06 (kept).

## How it was checked

Scratch copy of the working tree built with vite into my scratch folder (no prerender), served by
`scripts/qa/serve.mjs` with today's `public/index` (index-a's run of 06:58 UTC); `npx tsc --noEmit` (no error in these
files); Chromium through Playwright scripts (figures read from the page, font sizes and positions measured, pixel change
of the hero canvas, keyboard focus, screenshots at 1360/375/320 px, dark and light); behaviour tests in
`scripts/qa/flows/audit-home-journeys-network.mjs` — 17 flows, final run 07:37–07:52 UTC on the scratch build:
desktop 17/17 pass (one check of 4.3-network-names raced the page and passed on the retry; it now waits for the
button, re-run: pass), phone 15/15 pass (2 are desktop-only); talks-ui's `trunc.cjs` with the WCAG 1.4.12 spacing at
375 px: 0 cut texts on `/`, `/journeys`, `/people/network`, `/constellation`. After the last edits (labels, journey
headings, CSS journey bar, network Stat tiles; build of 07:59): home and journey flows 9/9 desktop and 8/8 phone,
network flows 5/5 desktop (the field-ring check of 4.3-network-list now waits for the ring's short transition); after
the neutral tone (build of 08:03): home flows 6/6 desktop and 6/6 phone — one desktop retry because
`/index/onthisday/12-06.json` answered 404 while the index generator was rewriting `public/index` (08:05; the
On-this-day block is timeplace-days'; the retry passed).

## Not checked

The prerendered pages and the live (Lovable) site; Firefox/Safari; a screen reader (only names and roles read by
script); the globe's motion on real GPU WebGL (software WebGL runs at under 1 frame a second here: the stop is read from
the code and seen as a decaying turn); its pulse ring and moving legs appear only after the reader picks a month or a
stay (read from `GlobePage.tsx`, not measured).

## Next

A10a-23 list bar; "On this day" as a journey; "new since the last visit" on the home page (with me-data, for the browser
key); the timeline, verse, book and palette links to journeys (owners, with the exported lookups).

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026)
Scratch `/tmp/claude-0/s/341990495187/scratchpad/b8/`, port 4981, scratch build of the tree of 06:02 UTC.

- **A9a-33 → fixed.** "What is new since the last visit" without a new browser key: `NewSince` in `FrontDoor.tsx`
  sums the syncs of both mirrors (`changelog.json`, `changelog_stage4.json`) recorded after the mark — the sync the
  reader last saw on What's new (`vani-whats-new-seen`, already written by that page) or, before a first look there,
  the first day of the reading record — in one line with a link to What's new; knowledge files are named
  "AI-extracted, pending review". Opening What's new moves the mark, so the line goes. Nothing new is stored, so
  "Delete my data" (DEVICE_TRACES, access.ts) needs no change. Flow `11.8-home-new-since` (new), 2× desktop, 2× phone.
- **A3b-29 → deferred** with the plan in the status line: the journey links all exist now (place, timeline year,
  verse, prose book, Gītā contents, one-chapter scriptures, occasions, home, palette); "A year with Śrīla Prabhupāda"
  needs a path per day (`/today/:md`) and a stop kind "day", because stops are matched by path alone and every day
  is `/today?md=`; "save this list as a journey" is a larger feature.

Files: `src/features/home/FrontDoor.tsx`, `scripts/qa/flows/audit-home-journeys-network.mjs` (+1 flow).
Regression on the same build: 11.8-home-front-door, 11.8-home-returning-row, 6.2-home-surprise pass, desktop and phone.
