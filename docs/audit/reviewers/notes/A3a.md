# A3a — the master timeline and the time lens (tracker rows 3.1, 3.2)

Reviewed commit `4274632bd` (own server, port 4905). Every time-lens finding was tried once more on the build of
`c2ee82182` (port 4932) and carries a `recheck` field; row 3.2 is judged against its new text. The timeline code and
row 3.1 are the same in both commits. Release 14 (`1814c1f3c`) changes only the sign-in page, the page head and the
manifest (`S/shared/delta/code_r14.diff`: five files, none in this area); rows 3.1 and 3.2 are identical in
`S/docs-r14/docs/FEATURE_TRACKER.md` (lines 115–116), so everything below also holds for release 14. Scratch folder `S/agents/A3a/` = `/tmp/claude-0/s/691897617006/scratchpad/audit/agents/A3a/`
(scripts `*.cjs`, results `out/*.json`, screenshots `shots/`, newest build under `shots/new/` and `out/*_new*.json`).
34 findings: 11 medium, 18 low, 5 ideas; none high or critical.

## (a) What I checked

- **Index first** (`expected.py` → `expected.json`): 3,854 talk files = 3,705 recordings + 149 second files; 4 files
  (3 recordings) dated to a month or year only; 6,582 letters = 6,522 full dates + 10 year-only + 50 undated.
- **`/timeline`** at 1440, 768 and 375 px in dark, light and sepia (27 screenshots, `shots/matrix/`; light and sepia
  looked at). Desktop by mouse and keyboard (`timeline_desktop.cjs`, `timeline_more.cjs`): year strip, bars, dots,
  labels, stays, key dates, "+N more", single day, drag, overview brush, eleven keys, kind switches, deep links and
  bad values, date jump, wheel / Ctrl + wheel, reduced motion, lens button, Back / Forward. Phone and tablet by
  touch (`timeline_touch.cjs`, `timeline_scrolltrap.cjs`, `overview_tap.cjs`): pan, pinch, tap, swipe, sizes.
- **The header time lens** (`panel_desktop.cjs`, `phone.cjs`, `panel_scroll.cjs`, `recheck_new.cjs`,
  `panel_claims.cjs`, `panel_themes.cjs`, `july1974.cjs`): drag, handles with keys, six period chips, 31 single
  years, Months, hover readout, Apply, Clear, Esc, click outside, Tab trap, reload; on a phone: first tap, jump,
  sizes, touch drag, swipes; three themes; all year counts against the index.
- **Every list under the lens 1 Jan 1970 – 31 Dec 1971** (`lens_table.cjs`): 33 addresses at 1440 px (reviewed commit)
  and again at 375 px (newest build); a lens with no items (1948) on 12 addresses; seven damaged stored values; two
  tabs; year links under a lens; the timeline button with all years and with exact days (`lens_edge.cjs`,
  `home_lens.cjs`).
- Shared results used: behaviour tests `3.1-timeline` and `3.2-lens` (pass on desktop twice and on the phone, no
  warnings) and `6.1-search` (its warning) in `S/agents/A11/flows-*/report.json`; smoke in three themes and two
  widths in `S/agents/A11/smoke-all/report.json` (`/timeline` ok, overflow 0).

### The lens table — 1 Jan 1970 – 31 Dec 1971

Desktop 1440 px at `4274632bd`; phone 375 px at `c2ee82182`: the same banners and the same counts on all 33
addresses, sideways scroll 0, 0 console errors (`out/lens_table_desktop.json`, `out/lens_table_phone_new.json`).

| Page | Narrows? | Says so? | Shown | Index | Right? |
|---|---|---|---|---|---|
| `/lectures` | yes | banner | 318 talks · 931,013 words | 318 · 931,013 | yes |
| `/letters` | yes | banner | 1,309 letters of 6,582 | 1,308 + 1 dated "1970" | yes |
| `/qa` | yes | banner; "the bars count whole years; the time lens narrows the list below"; "282 entries … 1 is not a question" | 281 questions | 281 | yes |
| `/people` | yes (first…last record overlaps) | banner + sentence | 517 people of 2,316 | 517 | yes; card numbers stay all-years (said) |
| `/people/satsvarupa` | yes | banner; "within the time lens" | 64 of 413 items | 64 letters, 0 talks | yes |
| `/people/network` | yes | own wording ("Period 1970–71 following the time lens") | — | — | no banner |
| `/constellation` | fades | own wording ("items outside 1970 – 1971 are faded") | — | — | no banner |
| `/places` | yes | banner | 28 of 112 places · 9 countries · 318 talks · 1,250 letters | same | yes |
| `/places/los-angeles` | yes | banner; "Years outside the time lens are dimmed" | — | — | yes |
| `/timeline` | yes | banner; "Time lens on" | 1,626 in view (1,308 / 234 / 1 / 50 / 33) + 1 not on the axis | same | yes |
| `/globe` | yes | banner | 318 talks · 1,250 letters with a known place | same | yes (arcs: A3b) |
| `/today?md=07-04` | yes | banner | 2 years | 2 | yes |
| `/day/1973-03-14` | no, by design | "This day lies outside the time lens (1970 – 1971)" | — | — | honest |
| `/explore/trends` | dims | banner; "These charts keep every year; the years outside the time lens are dimmed" | — | — | honest |
| `/knowledge/asked` | yes | banner | 929 questions of 16,901 | 929 | yes |
| `/knowledge/questions`, `/knowledge/analogies` (catalogues) | yes | own line: "Time lens 1970-01 – 1971-12 · undated sources (verses, books) hidden · clear" | 985 of 20,884; 742 of 11,929 | 985 of 20,884; 742 of 11,929 (recount of `public/kg/catalog`) | yes; items of partly dated talks and letters hidden, notice inexact (A3a-34) |
| `/` "The pulse of the corpus" | dims 11 of 14 columns | **no** | — | — | A3a-06 |
| `/` "On this day" | **no** | **no** | 10 years · 37 records | 2 years inside the lens | A3a-05, A3a-06 |
| `/search`, `/meaning` | **no** | **no** | 3,711 results; 50 passages (same as without) | — | A3a-05 |
| `/knowledge/time`, `/knowledge`, `/knowledge/browse`, `/journeys`, `/explore`, `/explore/atlas`, `/explore/heat`, `/explore/flows`, `/explore/words` | **no** | **no** | identical text with and without | — | A3a-05 |
| `/songs`, `/me` | n.a. | — | — | — | — |

**Partly dated and undated items under a lens.** The 3 recordings dated to a month or year and the 10 year-only
letters stay visible wherever the period touches their month or year (talks list, letters list, places, the timeline's
"Not on the axis" list, the panel's counts): under 1970–1971 that is 1 letter (dated "1970"), no talk. The 50 undated
letters are hidden under any lens — also under the "all years" lens of A3a-01. The knowledge catalogues are the
exception: they hide the items of partly dated sources too (8 questions, 6 analogies; A3a-34). The question atlas
(`/knowledge/asked`) keeps them: its 2 questions from the talk dated "July 1974" carry the month and are tested loosely. **A lens with no items** (1948):
every list shows an empty state that names the lens; no crash, 0 console errors. **Back / Forward:** the lens is not in
the address (not shareable; A3a-19); it survives a reload through `localStorage["vani-lens"]`. **Two tabs:** not kept
in step (A3a-12).

## (b) Design rules

| Rule | Result | Evidence |
|---|---|---|
| R1 width | pass | `/timeline` is `<Page wide>` like the other time-and-place pages |
| R2 colour | pass, one remark | letters lane `--c-letters`, the four talk lanes `--c-lectures` (kinds told apart by lane, so no kind colours needed); regions `--chart-1/2/3` as R2 allows, but `--chart-3` is close to the talks colour in light and sepia (A3a-15) |
| R3 / R4 headings | pass | h1 through `PageHeader`; period as card title; panel label small and uppercase |
| R5 cards | pass | `.card`, `p-3 sm:p-4` on the chart card |
| R6 buttons | pass | one `btn-primary` in the panel (Apply); none on the timeline |
| R7 selected state | **fail (low)** | the selected single year of the panel is solid accent like Apply (A3a-23); period chips and the timeline's year strip use the accent-soft look |
| R8 AI notice | n.a. | no AI-extracted content on the timeline or in the lens |
| R9 measure | n.a. | |
| R10 stat tiles | n.a. | |
| R11 charts | pass | timeline: title (the period), unit ("each bar counts 4 weeks" / "each dot is one talk or letter"), legend, per-lane scale notes ("full height: 113 in 4 weeks"), linear; lens histogram: axis, legend, "Per year / Per month" |
| R12 phones | **fail** | lens panel: 37 of 42 buttons under 44 px, 10–11 px text (A3a-10, the buttons now listed as open in the new row 3.2); banner buttons 20 px high, × overlaps the chip (A3a-22); timeline: lens button 36 px, text-table year buttons 31 × 16 px, 10 px chart text (A3a-31); the header chip's button is 42 px high inside its 44 px frame (the 1 px border is not part of the button — also reported as A9a-05 and A9d-14). Passing: icon buttons, year strip 44 × 44, kind switches, key-date chips, Close / Apply / Clear / Months; no DOM text under 12 px on the timeline; no sideways scroll anywhere |

## (c) Accessibility notes

- Lens panel: `role="dialog"` (no `aria-modal`), Tab stays inside (60 Tabs, 0 outside, 43 stops), focus starts on the
  first handle and returns to the chip on Esc and Apply; handles are sliders with `aria-valuetext` ("from July 1974");
  arrows move a year, Shift a month, PageUp/PageDown five years, Home/End, Enter applies; the figures are repeated in
  a hidden table; the readout is a live region. July 1974 was set with 11 key presses. Remarks: empty years at about
  3 : 1 (A3a-32); "1 letters" in the names (A3a-33); no typed dates (A3a-11).
- Banner: `role="status"`, two real buttons.
- Timeline: the canvas is `role="img"` yet focusable with eleven keys (WCAG 4.1.2); items and the overview brush
  have no keyboard route (A3a-16). The year strip, the zoom buttons, the list under the chart and "Key dates and
  year-by-year counts as text" give the same content to keyboard and screen-reader users.
- Touch: a finger on the chart cannot scroll the page (A3a-29); a tap on the overview strip collapses the view (A3a-30).
- Home chart "The pulse of the corpus": 14 mouse-only targets (A3a-20, area A9).
- Reduced motion: the timeline jumps at once instead of flying.

## (d) Measured figures

- Timeline: 10,224 items on the axis (6,522 letters, 2,199 classes, 515 morning walks, 778 conversations, 210 other),
  13 not on the axis; 1973: 855 (443 / 272 / 45 / 71 / 24); all 28 rows of the text table equal the index.
- `/timeline` layout shift while loading: 0.42 at 1440 px, 0.67 at 768 px, 0.59 at 375 px (two runs each; one shift,
  the footer) — documented as left to do.
- Lens panel: 31 of 31 year counts equal the index; periods 0/72, 120/37, 349/1,550, 727/1,968, 1,418/1,957,
  1,091/948 (talks/letters); 1974: 442 talks (455 files); July 1974: 32 talks, 36 letters, and the talks list then
  shows 32. Opening it on a page that has not loaded them fetches `stats.json` (114 KB) and `lectures.json` (1.0 MB
  raw, about 132 KiB gzip); the first figures shown are the exact ones (two runs).
- Phone (375 × 812): chip 58 × 42 in a 60 × 44 frame; panel 359 × 518; readout one 20 px line; period chips 28 px
  high, year buttons 27 × 24; one month = 0.77 px of the brush (0.98 on a desktop); after Apply the scrolled page
  keeps its place (scroll anchoring adds the banner's height).
- Knowledge catalogues under the lens (`catalog_recount.py`, `catalog_partial.cjs`): 1970–1971 → 985 of 20,884
  questions and 742 of 11,929 analogies, equal to the recount (index total 21,010; 126 entries without wording are
  left out by the page); 12,544 questions carry a date; February 1972 → 55 and 51 (two runs), without the 7 + 5
  items of the talk dated "February 1972".
- Touch on the timeline: vertical swipe of 260 px on the chart → page scrolled 0 px (phone and tablet, 2 runs each,
  two input methods); the same swipe on the list → 185 px.
- **Builder-reported defects (HANDOFF §6):**
  1. *Time lens jump on phones* — fixed at both commits: the first tap on ’73 selects it; the button stands at
     (144, 468) before and after; shared phone run of `3.2-lens` has no warning.
  2. *Lens counts duplicate recordings* — fixed at both commits (31 of 31 years; 1974 = 442).
  3. *Search counts lag* (area A4) — changed: while the per-kind counts are worked out the tabs show no figure
     (0–4.5 s in my two runs, 4.1 and 7.2 s in the shared runs under load), never the figures of another query; a
     false "0 results · 0 ms" appears first (A3a-28).
  4. *Time lens defects #1 and #3* — not enumerated in any document; read as the first and third of the three
     defects named in the same sentence (1 and 2 above).
  5. *Keep partly dated items visible* — done on the talks list, letters, places, the timeline's "Not on the axis"
     list and in the panel's counts (see the table); the new row 3.2 still carries the old sentence (A3a-14).
  6. *Panel scrolls into empty space* — present at `4274632bd` (scroll height 1,291 against 516 px), fixed at
     `c2ee82182` (A3a-08).

## (e) Not checked — what I could not check, and why

- Real fingers: the touch findings (A3a-09, A3a-29, A3a-30) come from synthetic touch input in headless Chromium
  (raw touch events and the browser's own scroll gesture agree) — worth one try on a real phone.
- The native date picker of "Go to a date" (headless Chromium shows none; the field itself was driven by script).
- Safari and Firefox; the live site (never signed in).
- The globe's travel arcs and "places so far" counter under a lens (row 3.2 "Limits") — A3b's page.
- Contrast figures of A3a-32 are computed with the glass panel laid over the page colour: approximate.
- The other four knowledge catalogues (chains, instructions, refuted, stories) under a lens: same code, not opened.
- A lens panel run on the release 14 build: not needed, the lens and timeline code are not in its difference.

## (f) Five upgrade ideas (each also an `idea` finding)

1. **The lens in the address** (A3a-19): `?lens=1970-01..1971-12`, "Copy link with this period", Back undoes a change.
2. **A page for a period** (A3a-24): numbers, stays, people written to, verses cited, questions asked, "read in
   order" — the lens as a destination and its shareable form.
3. **Stays and tours as ready-made periods** (A3a-25): the 383 stays of `journey.json` as choices in the panel and
   on the timeline's stay strip — also the phone's way to a precise period.
4. **Compare two periods** (A3a-26): a pinned period A against the current lens in the Trends charts.
5. **Step through the timeline's items with the keyboard and save a period as a reading list** (A3a-27).

Smaller ones are in the suggested fixes: a one-line notice where the lens does not apply and search inside the lens
(A3a-05), a linked year that suspends or moves the lens (A3a-03), typed month fields (A3a-11), tabs kept in step
(A3a-12).
