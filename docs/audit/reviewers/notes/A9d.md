# A9d — design rules R1–R12, site-wide (tracker row 11.3-rules)

Reviewed commit `4274632bd` (build on `http://127.0.0.1:4920`), re-checked on the build of `c2ee82182` (port 4934) for the ten changed
addresses, and against the diff of release 14 (`1814c1f3c`) for the page title and the sign-in page.
Evidence folder: `/tmp/claude-0/s/691897617006/scratchpad/audit/agents/A9d/` (`out/*.jsonl`, `out/analysis_*.txt`, `out/table.json`,
`out/chart_frames.txt`, `static/*.json`, `shots/`, `out-new/`, `shots-new/`). 32 findings: 7 medium, 25 low (5 of them ideas).

## (a) What was checked
- **Static search of `src/`** (229 files): phone grids, colour tokens, headings, small-uppercase strings, cards and shadows, buttons, AI notices,
  charts and scales, names, fonts. The ten files changed by `c2ee82182` were searched again in `S/src-new/src`.
- **Browser, 1440x900, dark:** the 82 addresses of `scripts/qa/smoke.mjs` + 13 detail pages = 95 — computed styles (column width, h1, primary
  buttons, selected states, notice, colour tokens, measure also at 768 px, shadows, card paddings, labels, numbers, charts, fonts). 0 console errors.
- **Browser, 375x812, touch:** the same 95 — sideways scroll in dark, light and sepia, controls under 44 px by component, text under 12 px,
  control rows that wrap.
- **Interaction pass, 47 addresses:** one unselected toggle of each kind clicked, the knowledge panel closed and open, header menus, the time lens.
- **Chart pass, 44 addresses:** every chart frame (title, unit, legend, scale, marks); the few-marks cases twice each in fresh contexts.
- **Font and name pass:** which face draws Bengali and Devanāgarī in the reader, on the embed card and on the home page (date set to a day whose
  verse is from Caitanya-caritāmṛta); journey titles and the site title; twice each.
- **Newest build (port 4934):** `/lectures`, two talks, `/qa`, `/letters`, two letters, `/people`, a person, the home page — desktop, phone,
  interaction and chart passes; 18 findings carry `recheck`.
- **Earlier review** `docs/reviews/2026-12-05-design-review.md`: 70 findings re-checked (list in (b4)).
- About 60 screenshots looked at.

## (b) Design rules

### (b1) Rule x section — pass / fail (number of places) / n.a.
"Places" are source places (class strings, components) unless a unit is given; "el." = rendered elements on the addresses of that section.

| Rule | Reading (18 addr.) | Talks, letters, people (10) | Time and place (9) | Search, explore (12) | Knowledge (17) | Coverage, provenance (14) | Songs (5) | My Atlas (4) | Shell, home, embed (6) |
|---|---|---|---|---|---|---|---|---|---|
| Phone grids, no sideways scroll at 375 | pass | pass | pass | pass | pass | pass | pass | pass | pass |
| R1 width | pass | pass | pass | fail (1: `/meaning` 1152 beside `/search` 1400) | pass | pass | fail (2 song pages 1024) | pass (`/admin/access` 768, protected, noted) | pass |
| R2 colour | fail (1) | pass | pass | pass | pass | fail (2) | pass | fail (2, gone in release 14) | fail (7) |
| R3 headings | fail (1) | fail (1) | fail (10) | fail (1) | fail (6) | fail (1) | fail (3; own h1 on the song page) | fail (4) | fail (14; own h1 on not-found and 3 embed frames; home hero by intent) |
| R4 labels | fail (2; 52 el.) | fail (5; 134 el.) | fail (7; 43 el.) | fail (5; 46 el.) | fail (1; 17 el.) | fail (1; 14 el.) | fail (9; 35 el.) | fail (4; 4 el.) | fail (22; 28 el.) |
| R5 cards (padding + shadow) | fail (8 + 5) | fail (1 + 1) | fail (8 + 8) | fail (6 + 2) | fail (5 + 0) | pass | fail (1 + 0) | fail (3 + 3) | fail (4 + 8) |
| R6 buttons | pass | pass | pass | pass | pass | pass | pass | pass | fail (1: two primaries on `/`) |
| R7 selected state | fail (2) | fail (1) | fail (1) | fail (3) | fail (1) | pass | fail (1) | fail (1, protected file) | fail (4) |
| R8 AI notice | fail (1: closed panel, verse and prose) | fail (2: closed panel, badge wording) | n.a. | n.a. | fail (3 wordings; `<KgNotice/>` on every address) | fail (3 wordings; `<KgNotice/>` on every address) | n.a. | n.a. | pass |
| R9 measure, display face | pass (74–75) | fail (1: transcript 77–90) | fail (1) | fail (2: `/meaning` 134; 2 titles) | fail (5 addresses, 22 titles of three lines) | fail (1: About lede 87–93) | fail (1: 80–85 at 768 px) | pass | pass |
| R10 numbers | fail (13 el.) | pass | fail (8 el.) | fail (7 el.) | fail (51 el.) | fail (6 el.) | fail (26 el.) | fail (1 el.) | fail (9 el.) |
| R11 charts | fail (2) | fail (1) | fail (4) | fail (1) | fail (4) | pass | n.a. | pass (empty profile only) | pass |
| R12 phones: controls under 44 px / text under 12 px | fail (812 / 31) | fail (118 / 78) | fail (113 / 38) | fail (79 / 34) | fail (200 / 84) | fail (84 / 0) | fail (47 / 37) | pass / fail (7) | fail (44 / 10; plus footer and tab bar on every page) |
| Names (menu = h1; honorific) | pass | fail (1) | fail (5 + 12 journey titles) | fail (1) | fail (3) | fail (1) | pass | fail (1) | fail (2 + site title) |
| Fonts | pass (note: CC chapter fetches the Bengali face without Bengali text) | pass | pass | pass | pass | pass | pass | pass | fail (2: Bengali on the embed card and in the verse of the day) |

R1 widths measured (1440 px): Scriptures, Books, dictionary, ślokas, songs lists, provenance, My Atlas 1152; talks, letters, people, time and place,
journeys, explore, constellation, search, knowledge, coverage 1400; song page 1024; `/meaning` 1152; `/admin/access` 768 (full table: `out/analysis_a.txt`).

### (b2) The 15 most frequent violations (for one pass by a builder)
| # | What | Count | Where (file:line) | Fix |
|---|---|---|---|---|
| 1 | Footer text links 16–17 px high at 375 px (R12) | about 3,680 (40 a page, 92 pages) | `src/components/shell/Footer.tsx:34`, `:39`, `:65–67`, "Top" `:68` | below `sm`: five folding groups of 44 px, or `inline-flex min-h-11 items-center` |
| 2 | Tab-bar labels 11 px (R12) | 460 (5 a page) | `src/components/shell/MobileNav.tsx:23` | `text-xs` |
| 3 | Hand-made small uppercase instead of `.label` / `.eyebrow` (R4) | 373 el., 56 strings in 31 files | `src/features/letters/LetterCard.tsx:22,25` (x100); `src/components/ui.tsx:42` (x88); `src/features/lectures/Transcript.tsx:137` (x56); `src/features/songs/SongPage.tsx:181`; `src/features/timeplace/DayPage.tsx:160`; `src/features/search/SearchPage.tsx:422`; `src/features/sem/ui.tsx:23`; full list `static/uppercase.json` | `.label`; `.eyebrow` only above a title |
| 4 | Contents heat cells 16x16 px as links (R12) | 232 | `src/features/reader/BookToc.tsx:72` | 24 px cells below `sm`, or the list alone on phones |
| 5 | Verse-label links 18 px high, in the `.eyebrow` look without a title (R12, R4) | 207 | `src/features/reader/Chapter.tsx:255` | `.label` look, `max-sm:min-h-11 inline-flex items-center` |
| 6 | § chips 27x16 px (R12) | 197 | `src/features/reader/VerseHub.tsx:173` | `.touch-target` or `min-h-11` below `sm` |
| 7 | Table-cell number links 9–30x17 px (R12) | 175 | `src/features/explore/TrendsPage.tsx:229`; `src/features/timeplace/PlacePage.tsx:85–86` | link the whole cell (`block px-3 py-3` below `sm`) |
| 8 | Bookmark button 78x42 px (R12) | 156 on 27 addresses | `src/components/BookmarkButton.tsx:45` | `max-sm:h-11` |
| 9 | Hand-made number tiles instead of `<Stat>` (R10) | 121 of 262 | `src/features/songs/SongsLibrary.tsx:87,117` (x26); `src/features/kg/panel/UnitPage.tsx:189` (x17); `src/features/reader/Library.tsx:71–73` (x13); `src/features/home/Home.tsx:370,407`; `src/features/explore/TrendsPage.tsx:208`; `src/features/provenance/About.tsx:35`; `src/features/kg/atlas/HubPage.tsx:83` | a compact `<Stat size="sm">` |
| 10 | Card paddings outside p-4 / p-5 / p-6 (R5) | 142 of 968 cards; 36 strings | `src/features/language/WordPage.tsx:149` (x36); place stays (x12); `Home.tsx` / `Library.tsx` `p-6 sm:p-7` (x8); list `static/cards.json` | the three steps |
| 11 | Dictionary and word-cloud links 19–27 px (R12) | 62 + 68 | `src/features/language/Dictionary.tsx:194`; `src/features/explore/WordsPage.tsx:35–38` | padding to 44 px below `sm`, or a list on phones |
| 12 | h2 outside 24 px / 18 px (R3) | 50 (30 px x19, 20 px x31) | `src/components/ui.tsx:63` (SectionTitle); `src/features/letters/parts.tsx:170`; `Home.tsx:189,262,368,430,509`; `src/features/songs/SongsLibrary.tsx:89`; `src/features/songs/parts.tsx:107`; `DayPage.tsx:77,180,186`; `src/features/embed/EmbedPage.tsx:170,199,226,231` | SectionTitle renders `.h-section` |
| 13 | Year chart drawn with one to four bars (R11) | 16,689 concept pages, 2,010 person pages | `src/features/kg/atlas/shared.tsx:181–193` + `ConceptPage.tsx:101`; `src/features/letters/PersonPage.tsx:165,373,425`; `src/features/reader/VerseHub.tsx:109` | a sentence or a small table under five marks, as `PlacePage.tsx:248` and `ConceptMap.tsx:18` do |
| 14 | Non-token shadows (R5) | 27 strings | `src/components/shell/MegaNav.tsx:74,112` (88 addresses); `src/components/BookmarkButton.tsx:66`; `src/components/VerseDrawer.tsx:72`; list `static/cards.json` | `shadow-e1/e2/e3` |
| 15 | Header time-lens button 58x42 px and solid-accent chosen year (R12, R7) | every page | `src/features/shell/TimeLens.tsx:158`, `:548` | `min-h-11`; the `.tab` look for the chosen year |

Also frequent, one place each: day-strip cells 17 px wide x30 (`DayPage.tsx:155`); place links in letter cards 16 px x26 (`LetterCard.tsx:41`,
`PersonPage.tsx:247`); kind chips of `/lectures` 23 px, three rows (`YearCategoryChart.tsx:142,145`); the closed knowledge panel without visible
notice (`src/features/kg/panel/KnowledgePanel.tsx:107`); `class="deva"` on Bengali text (`src/features/embed/embeds.tsx:61`, `Home.tsx:198`);
journey titles without the honorific (`src/features/journeys/definitions.ts:262`, `src/features/shell/title.ts:18`).

### (b3) Chart inventory (R11) — y = yes, n = no, – = does not apply
| Chart | File | Address | Kind | Title | Unit said | Legend | Linear lengths | Under 5 marks possible | Only repeats the list beside it |
|---|---|---|---|---|---|---|---|---|---|
| Hero constellation | `home/Constellation.tsx` | `/` | canvas, decoration (hidden from readers of the screen) | – | – | y | – | – | – |
| Citations by year | `reader/VerseHub.tsx:109–145` | `/verse/:id` | year bars that filter the list | n (label for screen readers only) | y (sentence: "the tallest stands for N") | y | y | **y** (guard is `> 1`; `/verse/ISO_01` three bars) | n |
| Citation heat of the contents | `reader/BookToc.tsx:53–72, 109–111` | `/read/:book` | heat cells + bars | y | y | y (labelled steps) | y | n | n |
| Chapter rail | `reader/Chapter.tsx:186–237` | `/read/:book/:divKey` | heat rail | n | y (caption) | y | – | y | n |
| When he spoke | `lectures/YearCategoryChart.tsx` | `/lectures` | stacked year columns | y | y ("talks", 9 px) | y (chips with counts, 3 rows at 375) | y | n | n (table offered) |
| Questions per year | `lectures/QaPage.tsx` | `/qa` | year bars that filter | y | y (values above the bars) | – | y | n | n |
| Thirty-one years, letter by letter | `letters/CalendarHeatmap.tsx` | `/letters` | heat calendar | y | y | y (1–3 … 25+) | – | n | n |
| The circle of correspondents | `letters/PeoplePage.tsx:129–147` | `/people` | bubbles | y | y ("Area = letters received") | y | y (area) | n | partly (same 150 people as the list; hidden on phones) |
| Month by month | `letters/PersonPage.tsx:373` | `/people/:slug` | mirrored month bars | y | y | y | y | **y** (2,010 of 2,316 pages; 1,453 with one item) | n |
| Network | `network/NetworkPage.tsx` | `/people/network` | force graph | n | y (label) | y | – | – | n |
| Timeline + year strip | `timeplace/TimelinePage.tsx:683` | `/timeline` | lanes + strip | y (range) | y | y (4 rows at 375) | **n** (strip: square root) | n | n |
| Globe + month bars | `timeplace/Globe3D.tsx:130` | `/globe` | globe with bars | n | y (caption) | n | **n** (square root) | n | n |
| Map of places | `timeplace/PlacesPage.tsx:72` | `/places` | dot map | n | **n** (no size key) | n | y (area) | n | n |
| Talks and letters, year by year | `timeplace/PlacePage.tsx:248` | `/places/:slug` | bars | y | y | y | y | n (table under five — good example) | n |
| Stays | `timeplace/PlacePage.tsx:270` | `/places/:slug` | time strip | n | y (label) | – | y | n (guarded) | n |
| Days around this day | `timeplace/DayPage.tsx:155` | `/day/:date` | 30-day strip of links | n | n | n | y | y | n |
| Four previews | `explore/ExploreHub.tsx` | `/explore` | thumbnails | y | – | – | – | – | – |
| Talks and letters per year | `explore/CorpusPulse.tsx` | `/`, `/explore` | year columns, 1947–64 in one | y | y | y | y | n | n |
| From the setting to the scripture | `explore/` (flows) | `/explore/flows` | sankey | y | y | y | y (ribbon width) | n | n (matrix offered) |
| Verse heat grid | `explore/HeatPage.tsx` | `/explore/heat` | canvas grid | y | y | y (labelled steps) | – | n | n |
| Four trend charts | `explore/TrendsPage.tsx` | `/explore/trends` | columns, bars, lines | y | y | y (4 rows at 375) | y | n | n (tables offered) |
| Sanskrit words | `explore/WordsPage.tsx:35–38` | `/explore/words` | word bubbles | y | **n** | n | – | n | n |
| Constellation | `network/ConstellationPage.tsx` | `/constellation/...` | radial graph | y | y | y | – | y | n |
| Journey strips | `journeys/parts.tsx:100` | `/journeys` | 70 small strips | n | **n** | n | y | **y** | n |
| Stops per month | `journeys/JourneyPage.tsx` | `/journeys/:slug` | bars that filter + map | y | y | – | y | y | n |
| Subject wheel | `kg/atlas/HubPage.tsx:218–270` | `/knowledge` | radial bars | y | y (but "bar length shows…") | n | **n** (`scaleRadial`, :226) | n | **y** (same 24 as the bars at :110; 13 labels cut, :252) |
| Subjects, bars | `kg/atlas/HubPage.tsx:110` | `/knowledge` | bars | y | y | – | y | n | n |
| Concept galaxy | `kg/atlas/GalaxyPage.tsx` | `/knowledge/atlas` | canvas scatter | y | y | y (kind, size) | – | n | n |
| Confidence | `kg/atlas/ReviewPage.tsx:118,250` | `/knowledge/review` | histogram | y | partly (only the peak has a value) | – | y | n | n |
| Mentions over time | `kg/atlas/shared.tsx:181–193`, `ConceptPage.tsx:101` | `/knowledge/concept/:id` | year bars | y | y | – | y | **y** (16,689 of 28,068 pages; 5,961 with one bar) | n |
| Related concepts ring | `kg/atlas/ConceptPage.tsx:257` | `/knowledge/concept/:id` | ring of nodes | y | n | n | – | y | **y** (the list beside it; labels cut) |
| When it is discussed | `kg/atlas/DomainPage.tsx` | `/knowledge/domain/:slug` | year bars | y | y | – | y | y | n |
| Concept map | `kg/panel/ConceptMap.tsx:18,129` | `/knowledge/unit/...` | node map | y | – | y | – | n (not drawn under five — good example) | n |
| Questions per year | `kg/asked/AskedPage.tsx` | `/knowledge/asked` | year bars that filter | y | y | – | y | n | n |
| Themes over time + 28 small charts | `kg/time/TimePage.tsx` | `/knowledge/time` | lines, small multiples | y | y | y | y | n | n |
| Coverage bars and grid | `pipeline/parts.tsx:147`, `pipeline/CoverageGrid.tsx:43,128` | `/pipeline`, `/pipeline/:collection` | stacked bar, grid | y | y | y (names its square-root scale) | stated | n | n |
| Reading calendar and charts | `me/MePage.tsx` | `/me` | heat calendar, bars | y | y | y | y | not judged (empty profile) | n |
| Word cloud + bars | `language/Dictionary.tsx:112,178` | `/dictionary` | cloud, bars | y | y | – | **n** (log, :178) | n | n |
| Time-lens histogram | `features/shell/TimeLens.tsx` | header, every page | year bars that select | y | y | – | y | n | n |

### (b4) The earlier review (`docs/reviews/2026-12-05-design-review.md`) at this commit
**Fixed (45):** D3 (`nav.ts`: tone only on the five collections) · D6 (no hand-made accent button left: `static/buttons.json`; `BookmarkButton.tsx`,
`QaPage.tsx`, `OpenData.tsx:57` use `.btn`) · D10 (`Home.tsx:338` "Talks") · D11 (`BOOK_TONE` gone) · D16 (`Home.tsx:176` `p-4 sm:p-9`, `:203`) ·
D17 (`Home.tsx:84` `sm:top-8`) · D19 (`SongPage.tsx:119,153`) · D21 (no type-coloured border in `SearchPage.tsx`) · D25 (`Footer.tsx:29`,
`MegaNav.tsx:70`: 10 px) · D26 (`EmbedPage.tsx:224` `grid-cols-1`; no sideways scroll) · D30 (`VerseLayers.tsx:124,131`, `Prose.tsx:266` `.measure`;
74–75 characters measured) · D31 (one row with a Layers menu) · D33 (`BookToc.tsx:111` `d.cites / max`) · D34 (`language/shared.tsx:15–16` all
verses) · D37 (`VerseLayers.tsx:102`) · D38 (no "texts" in `BookToc.tsx`, `Chapter.tsx`) · D39 (`Chapter.tsx:190` caption, `:228` fade) ·
D40 (`reader/bits.tsx:125`, `BookToc.tsx:84–85` `.tab`) · D42 (`VerseHub.tsx:93`, `RelatedVerses.tsx:59` `.h-section`) · D43
(`components/AuthorityBadge.tsx`, used by verse, prose, talk, letter) · D44 · D45 (`OpenData.tsx:57` `btn btn-sm`) · D47
(`HighlightsPage.tsx:125` "My Atlas") · D48 (`Compare.tsx:15` `TurnView`) · D50 (`LetterPage.tsx:127` `grid-cols-1`) · D51
(`lectures/lib.ts:138` `TALK_KIND_COLOR`) · D52 · D53 (`LecturesPage.tsx:213` "Talks") · D54 (h1 "Questions people asked Śrīla Prabhupāda",
"All" selected on arrival, `QaPage.tsx:129` `bg-lectures`) · D55 (`QaPage.tsx:94` `line-clamp-6`) · D56 (`RailCard` in `letters/parts.tsx`, used by
talk and letter pages) · D57 (`letters/parts.tsx:204` verses colour) · D61 (`PeoplePage.tsx:139` label from r ≥ 28, `:133` hidden on phones) ·
D64 (`ConstellationPage.tsx:468` PageHeader) · D70, D71, D72 (`timeplace/shared.tsx:138,172–173`: every talk lane `--c-lectures`) · D73
(`GalleryPage.tsx:80,118`, `HeatPage.tsx:196,210`) · D74 (place, day, today, journey 1400 like their landing) · D75 (`GlobePage.tsx:171,192`) ·
D77 (`PlacesPage.tsx:64–67` `<Stat tone>`) · D78 (`timeplace/shared.tsx:337` `showPicker()`) · D82 (`CorpusPulse.tsx:2,92`) · D90
(`pipeline/parts.tsx:25–26`) · D92 (`nav.ts` "Extraction coverage" = h1 `PipelinePage.tsx:125`).
**Fixed (further 9):** D93 (`HubPage.tsx:20,63` "Views answered") · D94 (`BrowsePage.tsx:47` `.btn`) · D95 (`max-w-4xl` in all four catalogue
files) · D97 (`ConceptMap.tsx:18` `MIN_NODES = 5`) · D98 (`RefutedPage.tsx:18,30`) · D101 (one primary a view) · D104 (`pipeline/embeds.tsx:164`
"Study notes cover …") · D112 (`LoginPage.tsx:25,30`) · D114 (140 grid strings, all with a base).
**Partly (15):** D1 (two widths hold except the song page and `/meaning` — A9d-01) · D2 (`convo` still in `ui.tsx`, `NotFound.tsx`, `index.css`,
`timeplace/shared.tsx` — A9d-02) · D4 (four h2 sizes, 41 hand-made — A9d-05) · D5 (49 label looks then, 13 now — A9d-06) · D7 (ten looks — A9d-17,
A9d-18) · D8 (85 % of cards on the three paddings — A9d-07) · D9 (header controls 44 px except the time-lens button 42 px; logo link 44 px from
`c2ee82182`) · D18 (`SongsLibrary.tsx:39`, `SongLists.tsx:28` use PageHeader; `SongPage.tsx:81` keeps its own h1 — A9d-04) · D27 (`.kbd` everywhere
but `CommandPalette.tsx:314,406`) · D91 (one component, six more wordings — A9d-19) · D110 (`MePage.tsx:117–122` `<Stat>`; one hand-made number) ·
D111 (menu "My Atlas"; `Shortcuts.tsx:57` still "My dashboard" — A9d-13) · D12 (shared buttons; two primaries in one view — A9d-08) · D35 (bundled,
`.beng` at the four listed places; two more places missed — A9d-24) · D41 (now `.eyebrow`, but as a link label without a title — A9d-06).
**As ruled:** D32 (the stage 4 marker stays on reading pages: `docs/DESIGN_RULES.md:51`).
Not re-checked: D13, D36, D58, D59, D62, D63, D65, D66, D76, D79, D80, D96, D99, D102, D113.

## (c) Accessibility notes
- Touch targets (A9d-14, A9d-15): 1,497 standalone page controls under 44 px on 54 of 95 addresses; 1,087 of them are under 24 px in one
  direction (WCAG 2.5.8, AA) — heat cells, § chips, verse labels, table-cell links, dictionary cloud. The footer links (16–17 px high) sit 27 px apart,
  which the spacing exception of 2.5.8 may cover; they still miss the project's own 44 px rule. My Atlas has no small page control.
- Text size (A9d-16): 1,147 pieces under 12 px; the tab-bar labels (11 px) are on every page; chart ticks go down to 8–9 px.
- Bengali script in the home page's verse of the day is marked `lang="sa"` (`Home.tsx:198`); there and on the embed card (language set
  rightly, `embeds.tsx:61`) it is drawn without the bundled face (A9d-24).
- The closed knowledge panel names AI-extracted material without visible words of the notice (A9d-20).
- Charts: nearly all carry a label with the numbers for screen readers and offer "the same numbers as a table"; the 28 small charts of
  `/knowledge/time` and three of the four previews on `/explore` are hidden from screen readers, their headings remain. The globe has a labelled wrapper
  (`Globe3D.tsx:159`).
- 67 sideways-scrolling regions were found at 375 px; 36 of them have neither a name nor focus of their own (chapter rail, catalogue chip rows,
  tables) — reachable through the controls inside, not checked with a keyboard.
- No sideways scroll of the page on any of 95 addresses in three themes.

## (d) Figures measured
- Phone grids: 140 class strings with a breakpoint `grid-cols-…`, 0 without a base. Sideways scroll at 375 px: 0 of 95 in dark, light, sepia.
- R3: 88 of 95 addresses have exactly one PageHeader h1; h2 sizes 24 px x118, 18 px x98, 20 px x31, 30 px x19; 41 hand-made headings in source.
- R4: 2,771 small-uppercase elements — `.label` 1,612, `.eyebrow` 786, hand-made 373 (13 looks).
- R5: 968 cards, 826 (85 %) on 16 / 20 / 24 px padding. R6: primary buttons per address — none on 71, one on 23, two on 1.
- R7: on arrival 67 selected controls in the `.tab` look, 37 in other looks. R8: `<KgNotice/>` on all 29 knowledge, coverage and stage 4 addresses.
- R9: purport 74–75 characters a line; `/meaning` 134; talk transcript 77–90; letters 70–71; About lede 87–93. Card serif 16 px x196, 17 px x73, 14 px x41, 15 px x7.
- R10: 262 display numbers, 112 in `<Stat>`, 121 hand-made. R11: 39 chart kinds in the inventory; concept pages with one to four bars 16,689 of 28,068.
- R12 at 375 px: 6,376 controls under 44 px = shell 4,048 + page 1,497 + inline 540 + chart marks 291; text under 12 px 1,147.
- Fonts: no font service, 0 outside hosts on 95 addresses. Bengali text as drawn against the bundled face: embed Cc. Ādi 1.1 242 px against 296 px,
  home verse of the day 297 against 351; in the reader 321 = 321.
- Newest build (`c2ee82182`): desktop figures identical on the nine changed addresses; phone: the logo link is 44 px, everything else unchanged.
- Release 14 sign-in page (port 4874, signed out, once; `out-new/r14-signin.json`, `shots-new/r14-signin.phone.png`): tab title "Vāṇī Atlas — Sign in",
  nothing about the contents; no sideways scroll at 375 px; no control under 44 px; one primary button; two texts at 11 px (the line above the
  name, "or by email"); h2 24 px and, at 1440 px, 30 px; its own h1 (protected file, noted only).

## (e) Not checked, and why
- The waiting screen and `/admin/access` (protected files) are not drawn in the plain build: read in source only. The release 14 sign-in page
  was opened once only, signed out, on the local copy (port 4874); nothing was typed or sent.
- Releases after `c2ee82182` were not measured in the browser (only the page title and sign-in page changed).
- Light and sepia at 375 px were measured by switching the theme class on the loaded page, not by fresh loads; colours inside canvases
  (timeline, globe, atlas) were not read; contrast was not measured (another reviewer's area).
- Hover and focus looks, keyboard order, reduced motion, print; Firefox and Safari; real devices. The look of the fallback for Bengali
  depends on the fonts of the device.
- Error and empty states for R2; My Atlas charts with data (fresh profile only); tablet width beyond the measure at 768 px.
- The live site was not used. Fifteen findings of the earlier review (listed above).
- The counts by component rest on my grouping of class strings; a builder should re-run `sweep.cjs phone` after a fix rather than trust the totals.
- Outside my area, seen in passing: the home page counts 3,854 talks (the index figure, with duplicate recordings) while `/lectures`,
  the timeline and the trends say 3,705.

## (f) Five ideas (also as findings A9d-27 … A9d-31)
1. A design-rule check with a baseline in the release script (hand-made uppercase, non-token shadows, card paddings, small text, `convo`, the
   honorific, grids without a base) — new hits fail the release, the baseline only shrinks.
2. One `<ChartFrame>`: title, unit, legend, the five-marks rule, tick text of at least 11 px and the table of the same numbers, by construction.
3. On phones fold the footer site map into its five groups and give `.chip` the 44 px touch area: two shared changes remove about three
   quarters of the small targets.
4. A living reference page `/design` with every shared block and every allowed state in three themes, added to the smoke test.
5. Three small shared pieces: SectionTitle on `.h-section`, a compact `<Stat>`, one family of choice controls with a legend toggle.

## Connections
`S/connections/A9d.jsonl` has 72 route patterns: menu and footer from `src/components/shell/nav.ts` (38 entries), in-page links from the shared crawl
of 1,500 pages, smoke = 82 addresses, flows = the three behaviour-test reports. No page without a way to it, except by design (embed frames, the old
address `/explore/constellation`, `/login` and `/admin/access`). Weak links: My Atlas does not link to Highlights & notes (A9d-32); `/search` has no
link to `/meaning` for the same words (being built, noted only).

## Summary table — rules R1–R12, site-wide
| Rule | Verdict | Places that break it | Worst examples (address) |
|---|---|---|---|
| R1 width | partly | 3 of 95 addresses | `/songs/:id` 1024 px inside the 1152 px songs section; `/meaning` 1152 px beside `/search` 1400 px |
| R2 colour | partly | about 12 places in source | old `--c-convo` on the not-found tile (`/this-route-does-not-exist`) and the talk embed (`/embed/talk/:id`); collection colours for states on `/whats-new` and the verse share card |
| R3 headings | partly | 7 addresses with their own h1; 41 hand-made headings; h2 in four sizes (50 of 266 outside 24 / 18 px) | `/songs/:id` own 48 px h1; `/` and `/letters` 30 px section titles; `/day/:date`, `/embed`, `/songs` 20 px |
| R4 labels | partly | 373 of 2,771 elements; 56 class strings in 31 files (13 looks) | `/letters` card stamps (x100); `/lectures/:id` speaker labels (x56); `/read/:book/:divKey` verse labels in the eyebrow look |
| R5 cards | partly | 142 of 968 cards off the three paddings (36 strings); 27 non-token shadows | `/dictionary/:word` rows (x36); `/places/:slug` stays (x12); the header menu panel on every page |
| R6 buttons | pass | 1 address | `/` shows "Read with purport" and "Surprise me" as primary in one view |
| R7 selected state | partly | 14 places, 9 looks beside `.tab` (37 of 104 selected controls on arrival) | the chosen year of the time lens in solid accent (every page); `/lectures` kind chips; `/verse/:id` underline tabs; `/timeline` lanes |
| R8 AI notice | partly | 6 other wordings; the closed panel on 4 kinds of reading page (`<KgNotice/>` itself on 29 of 29 addresses) | `/verse/:id`, `/lectures/:id`, `/letters/:id` closed knowledge panel without the words; `/knowledge/asked` and `/pipeline` own wordings |
| R9 measure | partly | 4 kinds of page over 75 characters; 27 display-face titles of three lines | `/meaning` 134 characters a line; `/lectures/:id` 77–90; `/about` lede 87–93; `/knowledge/questions` at 375 px |
| R10 numbers | partly | 121 of 262 display numbers on 9 addresses | `/songs` (26 tiles); `/knowledge/unit/...` (17); `/read` (13) |
| R11 charts | partly | 4 non-linear lengths; about 18,700 pages with one to four bars; 2 charts that repeat their list; 5 without unit or key | `/knowledge` subject wheel; `/knowledge/concept/:id` "Mentions over time"; `/timeline` year strip and `/dictionary` bars; `/people/:slug` "Month by month" |
| R12 phones | fail | grids and sideways scroll: 0; controls under 44 px: 1,497 on 54 of 95 addresses plus 40 footer links on every page; text under 12 px: 1,147 | `/read/SB` (268: heat cells 16 px); `/verse/SB_1_02_006` (191: § chips 27x16 px); footer links 16–17 px and tab-bar labels 11 px on every page |
