# Design review — 5 December 2026

A reviewer who changed nothing looked at a build of 19:56 UTC: 76 pages in dark at 1440×900 and 375×812, 29 of them also
in light and sepia, plus menus, the command palette and other states. This is the report as delivered (20:45 UTC). The
rules adopted from it are in `docs/DESIGN_RULES.md`; the screenshots and measured tables it cites (`shots/`, `ix/`,
`sheets/`, `tables/`) were working files of the build session and are not kept in the repository. File and line
references are those of the code at about 20:35 UTC and have drifted since.

## Verified
Images were read, not only the DOM.
- 76 routes in dark at 1440×900 and 375×812, full page.
- 29 of those also in light and sepia at 1440; 9 of those at 375.
- Dark only: command palette (empty, query, reference) at 1440 and 375; phone menu sheet; four of the five header menus (the "Listen & Letters" capture failed); display menu; time-lens popover; verse drawer; focus ring on two pages.

Already consistent, so leave alone:
- Dates use one formatter across 53 routes.
- Numerals are tabular (1,740 tabular against 174 not, mostly the percentages on `/pipeline` and the home teaser).
- Icons come in four sizes, and the focus ring is a 2 px accent outline.
- No console error on any route or theme.
- No document-level horizontal scroll at 375, and page ends clear the tab bar.
- Light and sepia are sound: nothing invisible or washed out, apart from D76 and D79.

## A. The ten highest-value changes

| # | Change | Evidence | Owner | Findings |
|---|---|---|---|---|
| 1 | Give every responsive grid a base `grid-cols-1` | At 375 every letter's text is cut off at the right edge; journey cards, the embed guide and the heat-grid list too. 58 grids are candidates. | talks/letters, time/place/explore, shell, me, kg | D50 D73 D26 D114 |
| 2 | One colour per collection; add `--c-songs`; nothing else may use the five | 16 breaks (section F2) | all | D2 D3 D11 D34 D51 D52 D57 D70–72 D90 D94 D98 |
| 3 | One page gutter: `Page` wide by default, narrow only for reading pages and forms | 5 column widths; title jumps 124 px between sibling pages | shell, plus one prop per page | D1 D74 |
| 4 | One heading and label scale | h2 at 6 sizes, h3 at 11, 49 uppercase-label styles | shell exports, all adopt | D4 D5 D41 D42 |
| 5 | One card, one button, one selected state | 36 card styles; 112 control styles; primary button in two looks (gradient ×23, hand-made flat ×29); 3 "selected" looks | shell exports, all adopt | D6 D7 D8 D12 D40 D110 |
| 6 | Reading measure and faces: purport and prose ≤ 72 characters; Q&A out of the display face; bundle a Bengali font | 83–88 characters a line; 12-line questions in Fraunces 20 semibold; Bengali falls back to a system sans | reader, talks | D30 D35–37 D55 |
| 7 | One AI notice; pipeline vocabulary off reading pages | 9 wordings in 4 forms; two stacked boxes under each purport with different counts and a file path | knowledge, reader, talks, home | D32 D91 D92 D104 |
| 8 | Name each thing once; nav label = page h1 | Talks / Lectures & conversations / Lectures; "Review status" opens "Pipeline health"; "My dashboard" opens "My Atlas" with crumb "You" | all | D53 D54 D93 D111, F4 |
| 9 | Fix charts that mislead or say nothing | Log-scaled bars beside numbers; globe opens at Nov 1977; Q&A opens on 1976; streamgraph and donuts; all-green coverage map | reader, time/place, talks, knowledge | D33 D54 D75 D79 D82 D92 D97 |
| 10 | Phone ergonomics | Verse starts at y≈395 of 812 behind a 4-row toolbar; header buttons 36 px; year labels collide; native date field | reader, shell, time/place | D9 D31 D75 D78, F3 |

## B. Weakest and strongest pages
**Weakest**
1. `/pipeline` and `/stage4/…`: operator vocabulary under a public nav item, a solid-green map, a second collection palette, two primary buttons.
2. `/constellation`: 36 link tiles and no picture, sharing its name with `/explore/constellation`.
3. `/qa`: walls of display-face text, pre-filtered to 1976, and the default order surfaces non-questions.

Runners-up are `/explore/trends`, `/knowledge/unit/…` and `/songs` (the one landing outside `PageHeader`). Separately, `/letters/:id` at 375 is broken rather than weak (D50).

**Strongest (use as the standard)**
1. `/lectures/:id`: segment rail, speaker turns, verse blocks.
2. `/letters`: heat map over the explorer; `/letters/:id` at 1440 is equally good.
3. `/people/:slug`: letters up, talks down, on one axis.

The verse text block is the typographic standard, and the command palette is the best-finished shell piece.

## C. Counted inconsistencies
- **Layout:** 5 main-column widths; 124 px title jump at 1440.
- **Type:** 6 h2 sizes, 11 h3 sizes; 15 serif passage sizes (the knowledge catalogues alone use 5 for one role); 41 distinct arbitrary `text-[…]` sizes (303 uses); 11 arbitrary tracking values.
- **Labels:** 49 uppercase-label styles (6 sizes from 9 to 14 px; tracking 0.02–0.22em).
- **Cards:** 36 styles (20 paddings, 5 radii); `.card` ×230 beside 49 flat look-alikes; raw Tailwind shadows about 40 against token shadows 25.
- **Controls:** 112 styles; 10 pill heights (22–40 px); 2 primary looks at 7 heights; 3 selected-state looks.
- **Colour:** 5 chart palettes; 16 breaks of one colour per collection; violet carries 7 meanings.
- **Wording:** AI notice in 9 wordings and 4 forms; 3 names for talks; 4 for the personal page; 3 for "views answered"; 3 presentations of the authority code.
- **Phone:** 5,352 targets under 44 px over 76 routes (3,950 under 32 px in one dimension); text at 11 px ×1,697, 10 px ×217, 9 px ×79; 4 pages with content cut off.

## D. Site-wide rules proposed
No new visual language; each rule makes the most-used or best-made variant the only one.

- **R1 Page width.** `src/components/ui.tsx:18` `Page`: 1400 by default; `narrow` (1152) only for chapter, verse, prose chapter, song, about, login, admin, not-found. Replace the one-offs 1024/768/576 with `narrow` plus an inner `mx-auto max-w-xl`. Minimum if the default flip is too risky: flip `compare`, `place`, `day`, `today`, `journey`, `/constellation`, kg `browse/concept/domain/review/unit` and `stage4` to wide, so a section never changes width between landing and detail. Text keeps its own `max-w`.
- **R2 Colour.** Reserved: verses `--c-verses`, talks `--c-lectures`, letters `--c-letters`, books `--c-books`, songs `--c-songs`.
  - `--c-songs` is new: copy `--c-convo` (dark `#c4a3ff`, light `#6f41c2`, sepia `#63389f`), add `--color-songs` at `src/index.css:64–68, 103, 130, 156`, and keep `--c-convo` as a deprecated alias.
  - Every other category uses `--chart-1…8` in an order declared once, or one hue.
  - Kinds of talk get one exported map in `src/features/lectures/lib.ts`: class `--c-lectures`, room conversation `--chart-1`, morning walk `--chart-6`, initiation `--chart-2`, interview `--chart-8`, other `--faint`.
  - Books of scripture are all saffron. UI state uses `--accent` only.
- **R3 Headings.** h1 as `PageHeader` has it. Section: `font-display text-2xl font-semibold tracking-tight`. Card title: `font-display text-lg font-semibold`. List item: `font-sans text-base font-semibold`. Publish `.h-section` and `.h-card` in `index.css`; `SectionTitle` (`ui.tsx:56`) drops `sm:text-3xl`. A heading that is really a label keeps its tag and takes `.label`.
- **R4 Labels.** `.eyebrow` (12/600/0.18em accent) for page and section eyebrows only. New `.label`: 0.6875rem / 600 / 0.12em / uppercase / `--faint` (0.75rem below 640 px) for stat labels, rail headings, table headers and legends.
- **R5 Cards.** `.card` only; `p-4` (item or stat), `p-5` (default), `p-6` (feature or chart). Inner boxes `rounded-xl bg-raised/50` without border. Shadows only `shadow-e1/e2/e3`.
- **R6 Buttons.** `.btn` / `<Button>` only; heights 32/40/48. Primary is `.btn-primary` (the existing gradient), one per view. On phones standalone buttons are at least 44 px.
- **R7 Selected state.** `.tab` (accent on `--accent-soft`) for every option-among-peers; solid accent only for the primary button. `Segmented` (`ui.tsx:295`) and the reader's copy (`reader/bits.tsx:100`) render `.tab` items.
- **R8 AI notice.** `KgNotice` only. Full: the present sentence. Compact: "AI-extracted, pending review". One box style: `rounded-xl bg-accent-soft/40 border border-line px-3 py-2 text-xs text-muted`.
- **R9 Measure.** Running serif text in at most `41rem` (`.measure`), about 71 characters. Quoted passages in cards use serif 16 or 17 px; never the display face beyond two lines.
- **R10 Stat tiles.** `<Stat>` only, value in ink, collection shown by the existing `tone` bar.
- **R11 Charts.** Title, unit and legend; linear lengths; at most 5 labelled sequential steps with a visible first step; no chart with fewer than 5 marks or one that only repeats an adjacent list.
- **R12 Phone.** Targets ≥ 44 px; text ≥ 12 px (11 only for chart ticks); `grid-cols-1` stated; toolbars take one row.

## E. Findings by owner
Format: id · severity · route · width/theme · `file:line` (grep string) · problem → fix · shot.

### E1. Shell, search, home, songs, embed, components, index.css
- **D1 high** · all · 1440 · `components/ui.tsx:18` (`export function Page`) · widths 1400 (33 routes), 1152 (36), 1024, 768, 576; title x=44 vs 168 → R1 · `S/knowledge.dark.desktop` vs `S/kg-browse.dark.desktop`; `tables/hdr.dark.desktop.txt`
- **D2 high** · all · `index.css:103,130,156` (`--c-convo`) · no songs token; violet marks conversations, Q&A bars, guest speakers, the home "Words" stat, Explore hub, dictionary and galaxy nav items, songs in search and pipeline, the "Serendipity" eyebrow → R2
- **D3 high** · menus and footer · all · `components/shell/nav.ts:24–80` (`tone:`) · 21 non-collection items tinted with collection colours (Songs rose, Embed rose, Source files teal, Stage 3→4 rose, Globe indigo, and so on); the home `Areas` tiles disagree with the nav (Timeline amber vs teal, Globe teal vs indigo) → tone only on Scriptures, Books, Songs (`songs`), Talks, Letters; all others `accent`; home tiles use the same values · `ix/nav-*.desktop.dark.png`, `ix/menu.mobile.dark.png`
- **D4 high** · all · `ui.tsx:56` (`SectionTitle`, used in 5 files) · about 90 hand-written h2 strings and 3 local copies (`home/Home.tsx:57`, `letters/parts.tsx:170`, `kg/atlas/shared.tsx:148`) → R3 · `tables/type.dark.desktop.txt`
- **D5 high** · all · `index.css:334`, `ui.tsx:152` (Stat label) · 49 label styles → R4 · `tables/labels.dark.desktop.txt`
- **D6 high** · many · `index.css:287` · 29 hand-made flat primaries → `btn btn-primary` (+sm/lg), then one primary per view · `S/songs.dark.desktop` (flat) vs `S/kg-unit.dark.desktop` (gradient). Locations:
  - `components/BookmarkButton.tsx:73`, `components/VerseDrawer.tsx:145`
  - `home/Home.tsx:221,281`
  - `songs/SongsLibrary.tsx:55`, `songs/SongPage.tsx:105,358`
  - `journeys/JourneyPage.tsx:44,170,263`, `journeys/JourneyBar.tsx:118,121`, `journeys/GalleryPage.tsx:91`
  - `lectures/QaPage.tsx:260`
  - `timeplace/GlobePage.tsx:181,212`
  - `kg/catalogs/BrowsePage.tsx:47`, `kg/atlas/HubPage.tsx:182`, `kg/atlas/GalaxyPage.tsx:287`
  - `me/MePage.tsx:59`
  - `network/NetworkPage.tsx:211`, `network/ConstellationPage.tsx:298`
  - `reader/ShareCard.tsx:151`
  - `explore/ConstellationPage.tsx:124,139,154,167`
  - `provenance/OpenData.tsx:57`, `provenance/SourceBrowser.tsx:246`
- **D7 medium** · many · three selected looks → R7 · `S/verse.dark.desktop`, `S/letters.dark.desktop`, `S/pipeline.dark.desktop`
  - Solid accent: `reader/bits.tsx:105`, `reader/BookToc.tsx:77`, `kg/atlas/GalaxyPage.tsx:115`, `songs/parts.tsx:50`, `songs/SongsLibrary.tsx:224,229`, `letters/parts.tsx:148`, `timeplace/GlobePage.tsx:148–149`
  - Accent-soft: `.tab`, `index.css:313`
  - Neutral thumb: `ui.tsx:295`
- **D8 medium** · all · 36 card combinations; 49 flat recipes (components 8, network 7, kg 7, letters 6, embed 5, pipeline 4) → R5 · `tables/cards.dark.desktop.txt`
- **D9 medium** · all · 375 · `components/Layout.tsx:75–88` (`h-9`, `size-9`), plus `TimeLensChip` and `HeaderMe` · four header controls at 36 px → below `lg`: `h-11 min-w-11`, `gap-2`
- **D10 medium** · `/` · all · `home/Home.tsx:85` ("Lectures & conversations"), `:163–165` (`dt … flex items-center`) · the only two-line counter label, with its dot floating left of the wrapped text → label "Talks"; `dt` `justify-center text-center`; no dot on "Words" (tone `convo`) · `S/home.dark.desktop`, `S/home.light.mobile`
- **D11 medium** · `/` · `Home.tsx:33` (`BOOK_TONE`), `:411` · SB cards teal, CC rose → all `verses`
- **D12 medium** · `/` · `Home.tsx:281` (`rounded-xl bg-accent px-5 py-3.5`), `:221` · a 52 px rectangle and a flat pill, both primary → `btn btn-primary btn-lg w-full`, `btn btn-primary`; the three small ones `btn btn-sm`
- **D13 low** · `/` · 1440 · `Home.tsx:265` (`justify-between`) · 150 px hole in the Serendipity card → `gap-5`, no `justify-between`
- **D16 medium** · `/` · 375 · `Home.tsx:188` (`p-6 sm:p-9`), `:214` (blockquote `border-l-2 pl-5 text-lg`) · about 25 characters a line → `p-4 sm:p-9`; blockquote `border-l-0 pl-0 sm:border-l-2 sm:pl-5 text-[1.0625rem] sm:text-xl` · `S/home.dark.mobile`
- **D17 low** · `/` · 1440 · `Home.tsx:97` (watermark `sm:top-0`) · glyph tops cut by the header → `sm:top-8`
- **D18 medium** · `/songs` · `songs/SongsLibrary.tsx:41–43,52,55`, `songs/SongLists.tsx:31`, `songs/SongPage.tsx:45,81` · own centred header (h1 60 px, eyebrow 0.2em, serif lede, 48 px field and flat primary) → `PageHeader`, `.input`, `btn btn-primary`, `Tabs` · `S/songs.dark.desktop`
- **D19 medium** · `/songs/:id` · all · `songs/SongPage.tsx` (grep `Provenance`), `:167` (`<Stage4Card kind="s"`) · the provenance card pushes the first stanza to y≈940 (second screen on a phone); below the song a card says "Not extracted yet: there is no stage 4 folder" → one provenance line above the lyrics, the full card after the last stanza; remove the stage 4 card · `S/song.dark.desktop`, `S/song.dark.mobile`
- **D21 medium** · `/search?q=surrender` · `search/SearchPage.tsx` (result card `border-`) · five type-coloured card borders in one list → border `--line`, keep the coloured badge, songs badge `--c-songs` · `ix/search-late.desktop.dark.png`
- **D25 low** · header and footer · `components/shell/NoteChip.tsx` (grep `rounded-[5px]`) · "AI" tag at 9 px on 73 routes → 10 px
- **D26 high** · `/embed` · 375 · `features/embed` (grep `mt-6 grid gap-6 lg:grid-cols-2`) · cards 600 px wide in a 375 px viewport, cut off → `grid-cols-1` · `ix/embed-clip.mobile.dark.png`
- **D27 low** · `reader/VersePage.tsx:188`, `home/Home.tsx:128` · hand-made `<kbd>` → `.kbd`

### E2. Reader, language, provenance, highlights
- **D30 high** · verse and prose chapter · 1440 · `reader/VerseLayers.tsx:75` (`max-w-3xl`), `reader/Prose.tsx:193,198` · 83, 88 and 84 characters a line (talk 71 and letter 67 are right) → `max-w-[41rem]` · `S/verse.dark.desktop`, `S/prose-chapter.dark.desktop`
- **D31 high** · `/verse/:id` · 1440 and 375 · `reader/VersePage.tsx:148–164` · 11 controls, 3 heights, 2 rows at 1440 and 4 rows at 375 → one row: mode switch, a "Layers" popover (5 toggles), a "⋯" menu (Copy with citation, Share card, Embed); text size is already in the Display menu · `S/verse.dark.mobile`
- **D32 high** · verse, prose, talk, letter, song · "KNOWLEDGE LAYER · 7 concepts" sits above "STAGE 4 · KNOWLEDGE-GRAPH FILE · 21 concepts · 179 KB · data/stage4/…" → keep the panel; remove `Stage4Card` from reading pages; one footer link "Extraction file and status →" · `S/verse.dark.desktop` (y≈1500–1800). Locations:
  - `reader/VersePage.tsx:173,175`, `reader/Prose.tsx:200,202`
  - `lectures/LecturePage.tsx:559,630`, `letters/LetterPage.tsx:171,269`
  - `songs/SongPage.tsx:167`
  - the card itself: `pipeline/embeds.tsx:73–104`
- **D33 medium** · `/read/BG`, `/read/SB` · `reader/lib.ts:281` (`Math.log1p`), `reader/BookToc.tsx:102` (`HeatBar value={heat(…)}`) · bar length is log-scaled beside the number (20 citations ≈ half a bar, 1,175 = full) → `value={d.cites / max}`; `heat()` for cell colour only, 5 labelled steps, first at 20 % · `S/book.dark.desktop`
- **D34 medium** · dictionary, word, ślokas · `language/shared.tsx:13–14` (`BOOK_TEXT`, `BOOK_BG`) · SB teal, CC rose, ISO indigo, NOI violet → all verses saffron · `S/word.dark.desktop`
- **D35 medium** · Caitanya-caritāmṛta verses, drawer, share card · `reader/VerseLayers.tsx:78`, `components/VerseDrawer.tsx:123`, `reader/Library.tsx:64`, `reader/ShareCard.tsx:107` · "Noto Serif Bengali" is named but not bundled → add `@fontsource/noto-serif-bengali` 400/600, `--font-beng`, `.beng` · `sheets/z_versecc.png`
- **D36 medium** · `/books/BBD/BBD_CH01` · `reader/Prose.tsx:144` (`first-letter:float-left`) · the drop cap lands on the lowercase "d" of an opening Sanskrit quotation whose lines are separate paragraphs → drop cap only on a prose first paragraph (uppercase start, over 200 characters); leading short lines become one centred italic verse block · `sheets/z_prose_top.png`. The same lines carry scan errors in the source ("sarvofya", "tofmāt", "arhofi" in `public/corpus/stage3/other_texts/BBD/BBD_CH01.json`); that is data for the corpus owner, not a design change.
- **D37 medium** · verse · 375 · `VerseLayers.tsx:102` (`text-center … leading-[2]`) · seven centred ragged lines → `text-left sm:text-center leading-[1.8]`
- **D38 low** · `reader/BookToc.tsx:96`, `reader/Chapter.tsx:137` · "39 texts" beside a "Verses" tile → "verses" for counts; keep "Text 2.13" as the label
- **D39 low** · chapter rail · `Chapter.tsx:199` · no legend, hard cut at the bottom → caption plus a 24 px fade mask
- **D40 medium** · `reader/bits.tsx:100–110`, `reader/BookToc.tsx:77` → R7
- **D41 low** · `Chapter.tsx:226` · "TEXT 2.1" in Fraunces 14/0.2em → `.eyebrow`
- **D42 medium** · verse · `reader/VerseHub.tsx` (h2 30 px) vs `network/RelatedVerses.tsx` (h2 20 px) → both `.h-section`
- **D43 medium** · verse "P0A Verified" badge (`VersePage.tsx:178`), talk "Authority P0B" chip (`lectures/LecturePage.tsx`), letter bare "P0D" pill (`letters/LetterPage.tsx:102`) → one shared `AuthorityBadge`
- **D44 low** · `/books` · `reader/Prose.tsx` (near `:80`) · internal codes (KRSNA, NOD, TLC…) as card eyebrows → remove
- **D45 medium** · `/open-data` · `provenance/OpenData.tsx:57` · about 28 primary "Try it" buttons → `btn btn-sm`
- **D47 low** · `/me/highlights` · `highlights/HighlightsPage.tsx` (crumb "You") → "My Atlas"
- **D48 medium** · `/compare/:id` · `reader/Compare.tsx` · speakers as inline bold → reuse `lectures/Transcript.tsx` turns

### E3. Talks, letters, people
- **D50 high, blocks launch on phones** · `/letters/:id` · 375 · `letters/LetterPage.tsx:106` (`grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]`) · with no base template the column grows to 668 px in a 375 px viewport and every line of the letter is cut off → add `grid-cols-1` · `sheets/z_clip_proof.png` (left), `S/letter.dark.mobile`
- **D51 high** · lectures, talk, Q&A · `lectures/lib.ts:124–127` (`CAT_COLOR`) · walk = verses colour, initiation = letters, interview = books, room conversation = convo → the R2 kind map, exported. Consumers: `YearCategoryChart.tsx:109,135,146`, `LecturesPage.tsx:62,74,276,292`, `QaPage.tsx:64,308`, `LecturePage.tsx:48,443` · `S/lectures.dark.desktop`
- **D52 medium** · talk, Q&A · `lectures/lib.ts:144–150` (`SPEAKER_HUES`) · guests cycle through collection colours → guests neutral (`text-muted`, `bg-raised`); voices bar in accent plus greys; "Asked by" chips without dots · `S/talk.dark.desktop`
- **D53 medium** · `/lectures` · `LecturesPage.tsx:202,210`, `provenance/About.tsx:128` · h1 "Lectures & conversations" → "Talks", eyebrow "Lectures, walks and conversations · 1966–1977"
- **D54 medium** · `/qa` · `lectures/QaPage.tsx:248,256`, year strip `:95–115` · title lacks "Śrīla"; opens on 1976 while the header says "All years"; bars violet; at 375 the selected year is off-screen → "Questions put to Śrīla Prabhupāda"; default all years; bars `--c-lectures`; 12 bars `min-w-0 flex-1` · `sheets/qa.dark.top.png`, `sheets/m2.png`
- **D55 high** · `/qa` · `QaPage.tsx` (question block near `:70–90`) · up to 12 lines in Fraunces 20/28 semibold; "Most substantial first" surfaces long non-questions → `font-serif text-[1.0625rem] leading-7 font-medium line-clamp-6` with "More"; default order by date
- **D56 medium** · letter vs talk rails · `letters/LetterPage.tsx:180–270` and `:276` (`Pill`), `lectures/LecturePage.tsx:23` (`Card`) · unboxed against boxed, 13 px against 14 px chips, two heading styles → one shared `RailCard`, `.label`
- **D57 medium** · letter · `LetterPage.tsx` (grep `Verses cited`) · verse marks in rose → `--c-verses`
- **D58 low** · `/letters` · `letters/LettersExplorer.tsx` (near `:150`), `letters/CalendarHeatmap.tsx` · date printed twice; first heat step close to empty → keep the stamp only; first step ≥ 30 %
- **D59 low** · count lines · letters use Fraunces and exact words, talks use Inter and compact → one pattern
- **D61 medium** · `/people` · `letters/PeoplePage.tsx` · names cut inside the largest bubbles → label only r ≥ 28 px; hide the chart below `sm` · `sheets/m1.png`
- **D62 low** · person · `letters/PersonPage.tsx` · empty card body when a letter has no opening line → reuse the letters card
- **D63 medium** · network · `network/ForceGraph.tsx` · labels collide in the core → label the top 12 plus hover, 3 px halo · `sheets/network.dark.top.png`
- **D64 medium** · `/constellation` · `network/ConstellationPage.tsx:469`, `:295` (h1 36 px) · a launcher with no visual and a duplicated name → open on a default centre; rename one (nav `nav.ts:50`); `PageHeader` · `S/constellation.dark.desktop`
- **D65 low** · talk and letter rails · `LetterPage.tsx:180` · hard cut → fade mask
- **D66 low** · `/lectures` · `LecturesPage.tsx:270–312` · three unlabelled chip rows → a `.label` per row

### E4. Time, place, explore
- **D70 high** · `/timeline` · `timeplace/shared.tsx:135–139` · walks in `--c-verses`, other talks in `--c-books`, conversations in `--c-convo` → every talk lane `--c-lectures` (the rows are labelled) · `sheets/timeline.dark.top.png`
- **D71 medium** · `timeplace/shared.tsx:195` · a hash over the collection colours → `--chart-1…6`
- **D72 low** · journeys · `timeplace/shared.tsx:94` (`LETTER_FILL`) · letters hatched here, solid elsewhere → solid
- **D73 high** · `/journeys` · 375 · `journeys/GalleryPage.tsx:118,80` · cards 684 px wide, cut off → `grid-cols-1`. Same on `/explore/heat`: `explore/HeatPage.tsx` (`grid items-start gap-5 lg:grid-cols-[…]`, and `ol … sm:grid-cols-2`) · `sheets/z_clip_proof.png` (right), `ix/z_clips.png`
- **D74 medium** · place, day, today, journey · 1152 under 1400 landings → R1
- **D75 medium** · `/globe` · `timeplace/GlobePage.tsx:36` (`?? MAX`), `:192` · opens on November 1977; at 375 the year labels run together → open on the first month with a record; below `sm` show three labels and give the scrubber its own row · `sheets/globe.dark.top.png`, `sheets/m1.png`
- **D76 medium** · `/globe` · light and sepia · `timeplace/Globe3D.tsx` · land and shaded ocean are the same grey; the halo reads as a smudge; labels sit under markers → ocean `--surface`, land `--raised` 8 % darker, no shading or halo in light/sepia, labels offset 10 px · `sheets/z_globe_ls.png`
- **D77 medium** · places · `timeplace/PlacesPage.tsx:80` (`absolute inset-y-0 left-0 bg-accent/10`), `:50–51`, `timeplace/PlacePage.tsx:90–91` · brown block behind each row; teal and rose figures in tiles → `bottom-0 h-0.5 bg-accent/60`; `<Stat tone>` · `S/places.dark.desktop`
- **D78 medium** · day, timeline · `timeplace/DayPage.tsx:129`, `timeplace/TimelinePage.tsx:656` (`type="date"`) · shows "03/12/1968" under "12 March 1968" → icon button plus `showPicker()`; also fold the duplicate "Radio Interview" cards
- **D79 medium** · `/explore/trends` · `explore/TrendsPage.tsx:20` (default `"stream"`), `:186`, `:294–295` · streamgraph by default; a second palette for talk kinds; donuts with 0.1 % and 0.0 % slices beside their own tables; "Words per year" in teal → default stacked; shared kind map; bars; stacked teal and rose · `S/explore-trends.dark.desktop`, `sheets/ls10.png`
- **D80 low** · `/explore/atlas` · `explore/AtlasPage.tsx` · legend lists a part as a peer of its whole; labels unreadable at 375 → indent; list view on phones
- **D82 medium** · `/`, `/explore` · `explore/CorpusPulse.tsx` · 1947–65 takes 60 % of the width, nearly empty → axis from 1965 with one "1947–64" stub

### E5. Knowledge (kg, pipeline)
- **D90 high** · pipeline, home teaser · `pipeline/parts.tsx:17` (`SERIES`), `:19` (`COLL_TONE`) · collections in blue, orange, green, amber, pink → the five collection tokens; songs → `songs` · `sheets/z_pipeline_cov.png`
- **D91 high** · AI notice · 9 wordings in 4 forms (section F2) → R8
- **D92 high** · `/pipeline`, `/stage4`, `/knowledge/review` · `pipeline/PipelinePage.tsx`, `pipeline/CoverageGrid.tsx`, `nav.ts:67–68` · public nav "Stage 3 → Stage 4"; "Review status" opens "Pipeline health / For the team"; "Orphans" and "Quarantined" tiles; 700 identical green cells → nav and h1 the same plain words, under More; the map shows only incomplete groups under one sentence · `S/pipeline.dark.desktop`
- **D93 medium** · `/knowledge` · `kg/atlas/HubPage.tsx:70` (`xl:grid-cols-7`), `:19–20,55–56` · seven tiles with numbers on two baselines; "Views refuted" / "answered" / "examined & answered"; "Step-by-step processes" / "Processes" → `xl:grid-cols-4`; "Views answered" and "Processes" everywhere
- **D94 medium** · `/knowledge/browse` · `kg/catalogs/BrowsePage.tsx:47` · six primaries; top borders in rose, teal, indigo, violet → `btn`; border accent or none
- **D95 medium** · catalogues · `Explorer.tsx:222` (`max-w-3xl`), `InstructionsPage.tsx:129` and `QuestionsPage.tsx:171` (`max-w-4xl`), `RefutedPage.tsx:43` (`max-w-5xl`), `QuestionsPage.tsx:78` (`rounded-3xl`) → `max-w-4xl` everywhere; `.card`
- **D96 medium** · kg text · serif at 15.68, 16.32, 16.48, 16.64 and 16.96 px for one role → 16, featured 17
- **D97 medium** · `/knowledge/unit/…` · `kg/panel/UnitPage.tsx`, `kg/panel/sections.tsx` · 7 points on 1102×460; 10 px labels; "1 Analogies" → height `min(460px, 140px + 36px·n)`; no map under 5 concepts; `.label`; singulars · `S/kg-unit.dark.desktop`
- **D98 medium** · `/knowledge/refuted` · `kg/catalogs/RefutedPage.tsx` · view in rose, reply in teal → `bg-raised` plus `.label`; reply with an accent rule
- **D99 low** · concept, domain and review tiles · dot in the label → `<Stat tone>`
- **D101 medium** · `pipeline/Stage4ItemPage.tsx:146,179` · two primaries → one
- **D102 low** · pipeline and compare selects · square native selects → `.input h-8 rounded-full text-sm`
- **D104 medium** · `/` · `pipeline/embeds.tsx:150`, placed at `home/Home.tsx:538` · the home page ends on "Stage 3 → stage 4 coverage" (breaks badly at 375) → "Study notes cover 94.9 % of the source texts"

### E6. Me
- **D110 medium** · `/me` · `me/MePage.tsx:41` (`Card`, flat), `:196` (`Tile`), `:59` (`btnPrimary`) → `.card p-5`, `<Stat>`, `btn btn-primary btn-sm`
- **D111 low** · nav "My dashboard" (`nav.ts:74`), h1 "My Atlas", crumb "You" → "My Atlas"; the tab "Me" stays
- **D112 low** · `/login` · `me/LoginPage.tsx` · 576 px column → narrow `Page` plus inner `max-w-xl`. `AdminAccessPage` (768 px) is a protected file: noted only.
- **D113 low** · `/me` · dark · empty calendar days barely visible → `bg-raised`
- **D114 medium** · `/me` · 10 responsive grids without a base template (no overflow seen yet) → `grid-cols-1`

## F. Tables
Per-route detail is in `$D/tables/*.txt`.

**F1. Widths and type**
- 1400: compare, constellation-verse, explore*, globe, journeys, kg catalogues, kg-atlas, knowledge, lectures, letter, letters, network, people, person, pipeline*, places, qa, search, talk, timeline.
- 1152: about, book, books, chapter, constellation, day, dictionary, embed, highlights, journey, kg-browse/concept/domain/review/unit, me, open-data, place, prose-*, read, slokas, source*, stage4, today, verse*, whats-new, word, songs, song-book, song-author, notfound.
- One-offs: 1024 song; 768 admin; 576 login.
- Shared `PageHeader` on about 60 routes: h1 48/48 Fraunces 600, eyebrow 12/600/0.18em, lede 18/28.
- Header outliers: songs (h1 60), song, song-book and song-author, constellation-verse (36), notfound (36), home and the embeds.
- Measure: verse purport 83, SB verse 88, prose 84, talk 71, compare 71, letter 67, song 45 characters a line. Body leading is 1.75 everywhere.

**F2. Colour: every break of one colour per collection**
1. `lectures/lib.ts:124` talk kinds (list, chart, talk page, Q&A).
2. `timeplace/shared.tsx:135–139` timeline lanes.
3. `explore/TrendsPage.tsx` talk kinds in `--chart-N`, a second palette for the same dimension.
4. `pipeline/parts.tsx:17` collections in chart colours.
5. `home/Home.tsx:33` book tones.
6. `language/shared.tsx:13–14` book colours.
7. `nav.ts` tones, and home Areas tiles that disagree with them.
8. Songs: rose in the nav, violet in pipeline and search, gold on its own pages.
9. `lectures/lib.ts:144` speaker hues.
10. Letter "Verses cited" in rose.
11. `kg/catalogs/BrowsePage.tsx` catalogue borders.
12. `RefutedPage` view and reply.
13. Q&A year bars, the home "Words" stat and the "Serendipity" eyebrow in violet.
14. Trends "Words per year" in teal.
15. `timeplace/shared.tsx:94` hatched letters and `:195` hashed hues.
16. Coloured stat numbers on places; dots in kg tiles.

Correct today, keep as the standard: home and explore pulse, place, person, on-this-day, verse hub, network graph (talks teal, letters rose).

Palettes in play: collection tokens; `--chart-N`; amber ramp; rose ramp; success green.

AI notice wordings:
- `KgNotice` full
- `KgNotice` compact, "Study aid · machine-extracted, pending review."
- `pipeline/embeds.tsx:22`, "AI-extracted, pending review" as plain text
- `PipelinePage.tsx:126,187`
- `Stage4ItemPage.tsx:189`, "machine-extracted and pending review"
- `KnowledgeBadge.tsx:32`, "AI-extracted study notes"
- review page, "Extracted pending review"
- nav chip
- header "AI" tag

Forms: tinted box, plain text, pill, 9 px tag.

**F3. Phone**
- Targets under 44 px by route (worst: chapter-cc 428, pipeline 410, qa 340, chapter 301) are in `tables/phone.dark.txt`.
- Small text is in `tables/small.dark.mobile.txt` (worst: qa 205, journeys 153, chapter-cc 103, network 90).
- Cut-off content: letter, journeys, embed, explore-heat.

**F4. Names to settle**
- Talks | Lectures & conversations | Lectures
- verses | texts
- Books | Prose books | Prose | Book chapters
- Songs of the Ācāryas | ācāryas
- Views answered | refuted | examined & answered
- Processes | Step-by-step processes
- Review status → Pipeline health
- My Atlas | My dashboard | Me | You
- Constellation ×2
- "Prabhupāda" without "Śrīla" in the Q&A h1

## G. Not looked at
- Motion, transitions and page-load animation: all captures used reduced motion.
- Hover and pressed states, apart from the focus ring on two pages.
- Any real device, and any browser other than headless Chromium. Bengali rendering was seen with this machine's fallback font only.
- Widths other than 1440 and 375: nothing between 376 and 1439, nothing above 1440.
- Light and sepia for the 47 routes outside the top tier, including every catalogue page, people, places, day, today, dictionary, compare, the stage 4 page and the embeds. Interaction states were dark only.
- Phone light and sepia beyond 9 routes.
- Page tails past 9,000 px (journeys is 22,233 px tall; also kg-concept, pipeline, chapter, talk).
- The access gate and landing page (access control is off in this build), and any signed-in state.
- Verse focus and recitation modes, the share-card dialog, the sing-along view, embed frames inside a host page, the "Listen & Letters" menu, print styles, and screen-reader behaviour.
- Contrast ratios were not measured; small faint text was judged by eye only.
- Whether each finding still holds after the builders' edits made since 19:56 UTC.
- The home "Areas" colour mismatch in D3 and the 24 px radius in D95 were seen in screenshots; their exact source lines were not opened.
