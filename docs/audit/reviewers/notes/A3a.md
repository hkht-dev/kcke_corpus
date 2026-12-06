# A3a — the master timeline and the time lens (rows 3.1, 3.2)

_First version saved 01:40 UTC while the review continues; sections marked "(open)" are completed at the end._

Reviewed commit `4274632bd` (own server, port 4905); every time-lens finding tried once more on the build of
`c2ee82182` (port 4932) — the result is in the `recheck` field of each finding. Scratch folder:
`/tmp/claude-0/s/691897617006/scratchpad/audit/agents/A3a/` (scripts `*.cjs`, results `out/*.json`, screenshots `shots/`).

## (a) What I checked

- **Index first** (`expected.py` → `expected.json`): 3,854 talk files = 3,705 recordings + 149 second files (`dupOf`);
  3,850 talk files with a full date, 4 files (3 recordings) dated to a month or a year, none undated; 6,582 letters =
  6,522 full dates + 10 year-only + 50 undated. Period 1 Jan 1970 – 31 Dec 1971: 318 recordings (classes 234, walks 1,
  conversations 50, other 33), 1,308 fully dated letters + 1 dated "1970" = 1,309, 281 questions on the Q&A page (282
  index rows, one is not a question), 517 of 2,316 people, 28 of 112 places in 9 countries, 929 of 16,901 questions in
  the question atlas, 1,626 items on the timeline axis + 1 "not on the axis".
- **`/timeline`** on the production build at 1440, 768 and 375 px, dark / light / sepia (27 screenshots,
  `shots/matrix/`), with interactions on the desktop: year strip, bar hover and click, dots hover and click, stays,
  key dates, "+N more", single day, drag pan, overview brush (new, move, resize), eleven keys, lane switches, deep
  links, date jump, plain wheel / Ctrl + wheel, reduced motion, the lens button, Back / Forward. Totals and the
  year table against the index.
- **The header time lens**: the panel (drag, handles with keys, six presets, 31 single years, Months, hover readout,
  Apply, Clear, Esc, click outside, Tab trap, focus return), persistence over a reload, all 31 year counts and the
  six presets against the index, the chip and the banner; on a phone: first tap, jump, sizes, touch drag, swipes.
- **Every list of the site under the lens 1970–1971** (38 addresses, table below), a lens with no items (1948,
  12 addresses), damaged stored values (7 kinds), two tabs, lens + year links, the timeline button with all years
  and with exact days.
- **Builder-reported defects** (HANDOFF §6) — see (d).

### The lens table — period 1 Jan 1970 – 31 Dec 1971 (desktop 1440 px; (open): phone column)

| Page | Narrows? | Says so? | Count shown | Index | Right? |
|---|---|---|---|---|---|
| `/lectures` | yes | banner | 318 talks · 931,013 words | 318 · 931,013 | yes |
| `/letters` | yes | banner | 1,309 letters of 6,582 | 1,308 + 1 year-only | yes |
| `/qa` | yes | banner + "the bars count whole years; the time lens narrows the list below" | 281 questions | 281 (282 rows, 1 not a question) | yes |
| `/people` | yes (people whose first…last record overlaps) | banner + sentence in the tally | 517 people of 2,316 | 517 | yes; card numbers stay all-years (said) |
| `/people/satsvarupa` | yes | banner + "within the time lens" | 64 of 413 items | 64 letters, 0 talks | yes; top figures stay all-years |
| `/people/network` | yes | own wording: "Period 1970–71 following the time lens" | — | — | notice, no banner |
| `/constellation` | fades items outside | own wording in the chart ("items outside … are faded", code line 503) | — | — | no banner |
| `/places` | yes | banner | 28 of 112 places · 9 countries · 318 talks · 1,250 letters | same | yes |
| `/places/los-angeles` | yes | banner + "Years outside the time lens are dimmed" | — | — | yes |
| `/timeline` | yes | banner + "Time lens on" | 1,626 in view (1,308 / 234 / 1 / 50 / 33) + 1 not on the axis | same | yes |
| `/globe` | yes | banner | 318 talks · 1,250 letters with a known place | same | yes (arcs not filtered — documented) |
| `/today?md=07-04` | yes | banner | 2 years (1970, 1971) | 2 | yes |
| `/day/1973-03-14` | no (a day page shows its whole day) | "This day lies outside the time lens (1970 – 1971)" | — | — | honest |
| `/explore/trends` | dims years outside | banner + "These charts keep every year; the years outside the time lens are dimmed" | — | — | honest |
| `/knowledge/asked` | yes | banner | 929 questions of 16,901 | 929 | yes |
| `/knowledge/questions` (and the other catalogues) | yes | own line: "Time lens 1970-01 – 1971-12 · undated sources (verses, books) hidden · clear" | 985 of 20,884 | — (not recomputed) | notice, different wording |
| `/knowledge/analogies` | yes | same own line | 742 of 11,929 | — | notice |
| `/` — "The pulse of the corpus" | dims 11 of 14 columns | **no** | Talks 3,705 · Letters 6,532 | — | A3a-06 |
| `/` — "On this day" | **no** | **no** | 10 years · 37 records (same as without) | lens: 2 years | A3a-05, A3a-06 |
| `/search?q=Krishna` | **no** | **no** | 3,711 results (same) | — | A3a-05 (documented as not reading it) |
| `/meaning?q=…` | **no** | **no** | 50 passages | — | A3a-05 |
| `/knowledge/time` | **no** | **no** | — | — | A3a-05 |
| `/knowledge`, `/knowledge/browse` | **no** | **no** | hub figures | — | A3a-05 |
| `/journeys` | **no** | **no** | 12 journeys by year | — | A3a-05 |
| `/explore`, `/explore/atlas`, `/explore/heat`, `/explore/flows`, `/explore/words` | **no** | **no** | — | — | A3a-05 |
| `/songs`, `/me` | n.a. (no dated lists) | — | — | — | — |

Partly dated items under a lens: the three recordings dated to a month or year and the ten year-only letters stay
visible wherever the period touches their month or year (talks list, letters list, places, the timeline's "Not on
the axis" list, the panel's own counts); the 50 undated letters are hidden under any lens (the letters list says
"1,309 letters of 6,582"). Strict (full date only): Q&A, knowledge catalogues, random pick — no partly dated item
exists there except through the 3 recordings.

## (b) Design rules (my area)

| Rule | Result | Evidence |
|---|---|---|
| R1 width | pass | `/timeline` is `<Page wide>`, like `/places`, `/globe`, `/day/:date` |
| R2 colour | pass with a remark | letters lane `--c-letters`, the four talk lanes `--c-lectures`; regions `--chart-1/2/3` (allowed) but `--chart-3` is within ΔE 7–8.4 of the talks colour in light and sepia (A3a-15) |
| R3 / R4 | pass | h1 through `PageHeader`; card titles in the display face |
| R5 cards | pass | chart card `p-3 sm:p-4`, list cards `.card` |
| R6 buttons | pass | one `btn-primary` in the lens panel (Apply); the timeline has none |
| R7 selected state | fail (low) | the selected single year in the lens panel is solid accent (`bg-accent text-accent-ink`), the look of the primary button; presets and the year strip use the accent-soft look (A3a-23) |
| R8 AI notice | n.a. | no AI-extracted content on the timeline or in the lens |
| R9 measure | n.a. | |
| R10 stat tiles | n.a. | |
| R11 charts | pass | title (the period), unit ("each bar counts N days" / "each dot is one talk or letter"), legend (lanes with counts, regions, key dates); lane scales are per lane and labelled; the lens histogram has an axis, a legend and "Per year / Per month" |
| R12 phones | fail | lens panel: presets 28 px, year buttons 27 × 24 px, 11 px and 10 px text (A3a-10, now listed in the new row 3.2 as a further improvement); banner buttons 20 px high, the × hit area overlaps the chip (A3a-22); timeline (open) |

## (c) Accessibility notes

- The lens panel is a `role="dialog"` without `aria-modal`; Tab stays inside (60 Tabs, 0 outside, 43 stops); focus
  starts on the first handle and returns to the chip on Esc and Apply. Handles are `role="slider"` with
  `aria-valuetext` ("from 1970"); arrows move a year, Shift a month, PageUp/PageDown five years, Home/End, Enter
  applies. The same figures are in a visually hidden table. The readout is `aria-live`.
- The banner is `role="status"`; its two controls are real buttons.
- The timeline canvas is `role="img"` with `tabindex="0"` and eleven keys; items on it and the overview brush have
  no keyboard route (A3a-16); the list under the chart, the year strip and the "key dates as text" list are the
  keyboard route.
- Home page chart "The pulse of the corpus": 14 mouse-only click targets (A3a-20, out of area).
- Reduced motion: `flyTo` jumps at once; the panel has no animation that matters.

## (d) Measured figures

- `/timeline` layout shift while loading: 0.42 at 1440 px, 0.67 at 768 px, 0.59 at 375 px (two runs each).
- Timeline totals: 10,224 on the axis (6,522 letters, 2,199 classes, 515 morning walks, 778 conversations, 210 other),
  13 not on the axis; all 28 year rows of the text table equal the index.
- Lens panel year counts: 31 of 31 years equal the index (recordings counted once; partly dated items in their
  year); presets 0/72, 120/37, 349/1,550, 727/1,968, 1,418/1,957, 1,091/948 (talks/letters) all equal the index.
- Lens panel on a phone: 37 controls under 44 px; one month is 0.77 px wide (0.98 px on a desktop).
- Builder-reported defects: see the list in the final version (open).

## (e) What I could not check, and why

- The native date picker of "Jump to a date" (headless Chromium has no picker UI); real pinch on a real phone;
  Safari and Firefox; the live site (never signed in — only the shared signed-out checks).
- "Time lens defects #1 and #3" are not enumerated in any document; I read them as the first and third of the three
  behaviour-test defects named in the same sentence of HANDOFF §6 (the jump on phones; duplicate recordings).

## (f) Five upgrade ideas

(open — see the `idea` findings)
