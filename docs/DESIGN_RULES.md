# Design rules

One look and one vocabulary for the whole site. Decided on 5 December 2026 from the design review of that day
(`docs/reviews/2026-12-05-design-review.md`: 76 pages in three themes at desktop and phone width, findings D1–D114, rules
R1–R12). Whoever adds or changes a page follows these; a rule is changed here first, then in the code.

## In place (shared, in `src/index.css` and `src/components/ui.tsx`)
- **Phone grids.** Every `grid` that states its columns only at a breakpoint has a base `grid-cols-1` (66 grids, fixed
  on 5 Dec 2026: without it a long line or a wide chart pushes the column past the screen — letters, journeys, the heat
  list and the embed guide were cut off at 375 px). A new grid with `sm:/md:/lg:grid-cols-…` always gets `grid-cols-1`.
- **Shared classes and tokens** (use them, do not re-create them locally):
  - `--c-songs` + utilities `text-songs / bg-songs / border-songs` (violet). `--c-convo` is its old name: no new uses.
  - `.label` — small uppercase grey label (stat labels, rail headings, table headers, legends).
  - `.h-section` — heading of a section of a page. `.h-card` — title of a card.
  - `.measure` — max-width 41rem (about 71 characters) for running serif text.
  - `Tone` in `src/components/ui.tsx` has `"songs"`; `<Stat>` uses `.label`.

## Rules
- **R1 width.** A section must not change width between its landing page and its detail pages. Add `wide` to `<Page>` on:
  compare; place, day, today, journey; `/constellation` (network); knowledge browse / concept / domain / review / unit;
  the stage 4 item page. Reading pages (chapter, verse, prose chapter, song, about) stay narrow. Text keeps its own measure.
- **R2 colour — one colour per collection, and those five colours mean nothing else.**
  verses `--c-verses` · every kind of talk `--c-lectures` · letters `--c-letters` · books `--c-books` · songs `--c-songs`.
  - All books of scripture (BG, SB, CC, ISO, NOI …) are verses colour. No per-book colours.
  - Kinds of talk, when a chart must tell them apart, use ONE exported map:
    `import { TALK_KIND_COLOR, talkKindColor, CAT_GROUPS } from "@/features/lectures/lib"`.
    `TALK_KIND_COLOR: Record<CatGroup, string>` with CatGroup = regular_class | room_conversation | morning_walk |
    initiation | interview | other; values are CSS variables (`var(--c-lectures)`, `var(--chart-1)`, `var(--chart-6)`,
    `var(--chart-2)`, `var(--chart-8)`, `var(--faint)`). `talkKindColor(cat)` takes any raw `cat` of lectures.json (small
    occasions fold into "other"). `CAT_GROUPS` is the fixed order. On a canvas, resolve the variable with
    getComputedStyle first.
  - Any other category: `--chart-1…8` in a declared order, or one hue. UI state (selected, active): `--accent` only.
  - People who ask or speak are not collections: neutral chips (`bg-raised text-muted`), no cycling collection hues.
  - **The accent and the verses share one amber** (decided 6 Dec 2026, audit A9a-34): dark `#f6b94c` for both; light
    `#a65206` / `#a25503`; sepia `#8e4504` / `#914b03`. The amber is the brand (the mark's gradient) and the verses are
    the heart of the site, so it stays — and it may therefore mean only two things: *the verses*, and *UI state*
    (selected, active, focus, the one primary button). A figure, icon or heading that belongs to no collection is drawn
    in ink (R10), never in the accent: on the home page the tiles Q&A, Timeline, Globe, People, Sanskrit dictionary,
    Explore and On this day show their figure in ink; the Q&A tile (exchanges from the talks) takes `--c-lectures`.
- **R3 / R4 headings and labels.** h1 through `PageHeader`. Section heading `.h-section`; card title `.h-card`; list item
  `font-sans text-base font-semibold`. `.eyebrow` only above a page or section title; everything else small-and-uppercase
  is `.label`.
- **R5 cards.** `.card` with `p-4` (item, stat) / `p-5` (default) / `p-6` (feature, chart). Shadows only `shadow-e1/e2/e3`.
  Tailwind's own steps are mapped onto them in `src/index.css` (`shadow-xs/sm` = e1, `md/lg` = e2, `xl/2xl` = e3, 6 Dec
  2026, audit A9d-07), so a stray `shadow-xl` follows the theme — but write the token. A list of many short rows is one
  card with `divide-y` rows, not a card per row; a feature card does not grow past `p-6` at wider screens (an empty or
  "nothing found" note included). Two kinds keep a smaller padding on purpose: a card that is only a frame for a
  toolbar, a list or a chart that pads its own rows (`p-1.5`–`p-2.5`), and a phone step down to `p-3` under a `sm:p-4`
  or `sm:p-5` card (7 Dec 2026, A9d-07). The rule is
  about elevation (how far a surface stands off the page): an inset ring drawn with `box-shadow: inset 0 0 0 1px …` (a
  hollow marker, a pipeline cell, a highlight's ring) and the small light under the menu's 2 px current-page line and
  dot are drawing, not elevation, and stay as they are.
- **R6 buttons.** `.btn` (+ `btn-sm`, `btn-lg`). The primary action is `btn btn-primary` — ONE per view. Hand-made
  `bg-accent …` buttons go (list in D6). A row of equal actions ("Try it" ×28) is `btn btn-sm`, not primary.
- **R7 selected state.** One look for "this option among its peers": the `.tab` look (accent text on `--accent-soft`).
  Solid accent is for the primary button only. `Tabs` and `Segmented` (ui.tsx) carry it. The one other pattern is
  show/hide of a legend ("many of many": timeline lanes, chart series): `<LegendToggle>` — a colour dot and the name;
  hidden = faded dot and struck-through name.
  The state is never told by colour alone (6 Dec 2026, audit A9b-28 / A9b-18): the selected look also draws a 1.5 px
  ring of the accent inside the option's edge, and in forced colours (Windows contrast themes) a Highlight outline.
  `src/index.css` gives both to `.tab` (`aria-selected` / `aria-checked` / `aria-current="page"` / `.is-active`), to a
  `.chip` with `aria-pressed="true"` (CHIP_ON), to any pressed or checked option drawn on `bg-accent-soft`, and to the
  sliding pill of `Segmented`. A new selectable control uses one of these, with its ARIA state set.
- **R7a controls and links.** The edge that shows where a form control is (text field, select pill, checkbox box,
  switch track) is `--control` (`border-control`, ≥ 3:1 on every surface, WCAG 1.4.11, audit A9b-27); `--line` is for
  dividers and cards only. Inside an `input`, `select`, `textarea`, a `[role=checkbox|switch|combobox|searchbox]` or a
  `<label>` or `<div>` that directly wraps a field or select (a search box), `border-line` / `bg-line` already resolve to
  `--control`. A link inside a sentence (`p`, `dd`, `figcaption`, `blockquote`) is underlined (WCAG 1.4.1, audit
  A9b-16); links styled as `.btn`, `.chip` or `.tab` keep their look, and `no-underline` opts out where a link is not in
  running text.
- **R8 AI notice.** Only `<KgNotice/>` (full sentence, or compact: "AI-extracted, pending review"). No other wording.
- **R9 measure.** Purport and prose chapter text: `.measure`. Quoted passages in cards: serif 16–17 px; the display face
  never runs beyond two lines.
- **R10 stat tiles.** `<Stat>`; the number in ink, the collection shown by `tone`. Inside a card or a list of tiles,
  `<Stat size="sm">`; a tile that leads somewhere takes `to`.
- **R11 charts.** Title, unit and legend; lengths on a linear scale (log only for colour, with labelled steps); no chart
  with fewer than 5 marks; no chart that only repeats the list beside it. A chart opens on its most telling state.
- **R12 phones.** Standalone controls at least 44 px; text at least 12 px (chart ticks may be 11); toolbars take one row.
- **R13 speed.** A page's first visit may not grow: `scripts/qa/budgets.json` holds, per route, today's weight (all
  files, gzip), script, CSS, fonts, data, requests, layout shift at 1440 and 375 px and the time to the heading, plus a
  margin; `node scripts/qa/budgets.mjs` (`npm run test:budgets`) fails when a route is over. The goals beside them
  (audit A9c-18): reading page 700 KB with 100 KB of data, list 900/200, picture 1,000/300 (globe 1,300), knowledge
  catalogue 1,000/500, home 600, first search result 800 KB and 25 requests, layout shift 0.05 at both widths, shell
  script 250 KB, CSS 35 KB, fonts 150 KB. A change that makes a page heavier says why in its commit and raises the
  budget with `--write`. (Roadmap U14 proposed 600 KB / 1 MB / 1.5 MB and fonts 250 KB; the per-kind figures of A9c-18
  are the ones kept.)
- **R14 focus and scroll.** The window never scrolls smoothly by itself (`html { scroll-behavior: auto }`): a jump that
  should glide asks for it (`scrollTo({ behavior: "smooth" })`). A control reached with the keyboard is scrolled clear of
  the sticky header, of a page's own sticky bar and of the phone tab bar (scroll margins on `:focus-visible`, WCAG
  2.4.11); a page that pins a bar of its own taller than about 7 rem gives its controls a larger `scroll-mt-*`. Audit
  A9a-01, A13-01/02, A1a-21, A9b-04/05. With "reduce motion" nothing moves: `src/index.css` sets every transition and
  animation to 0 s (not a short time), so a style change is in place at once and code that measures right after it
  reads the new values; an animation still ends in its end state. A JS motion (framer-motion, a smooth `scrollTo`)
  checks the setting itself. Never wait for `transitionend` — it does not fire for these readers.
- **R15 print.** On paper the shell, `.no-print` and fixed layers are left out; a full-screen reading layer that is the
  text (verse focus and recitation modes) carries `.print-sheet` and prints in place; a page whose text is not from the
  BBT books names its own source with a `.print-credit` element (it replaces the closing BBT line). Audit A1a-19, A7a-14.

## Two rulings that differ from the review
1. **D32 — the stage 4 marker stays on every reading page.** The owner asked that every text shows whether its stage 4
   file exists, and links to it. So nothing is removed: `Stage4Card` (`src/features/pipeline/embeds.tsx`) itself becomes
   ONE quiet line at the foot of the text — "Knowledge file: extracted · 21 concepts · File and status →" or "Knowledge
   file: not extracted yet · Status →" — instead of a card with a file path. Reading pages keep their
   `<Stage4Card …/>` call; do not remove or move those calls.
2. **Questions.** Three things keep three names:
   - `/qa` — the exchanges in the exact words of the talks: h1 "Questions people asked Śrīla Prabhupāda".
   - `/knowledge/questions` — the catalogue "Questions the teachings answer".
   - `/knowledge/asked` (new) — "Question atlas": the questions mapped by year, kind, theme and asker.

## Names (one name per thing; nav label = page h1)
- "Talks" (nav, h1; eyebrow "Lectures, walks and conversations · 1966–1977"). "Lectures" only for the kind "class".
- Counts say "verses" ("39 verses"); the label of one verse stays "Text 2.13".
- "Books" for the prose books. "Songs" / "Songs of the ācāryas".
- "Views answered" (not refuted / examined). "Processes" (not step-by-step processes).
- "My Atlas" (nav, h1, breadcrumb). The tab-bar item stays "Me".
- Always "Śrīla Prabhupāda".
- `/pipeline`: nav label and h1 "Extraction coverage" (which texts have a knowledge file, which are waiting), under
  More. `/knowledge/review`: nav label and h1 "Review status". No "Stage 3 → Stage 4", "Pipeline health", "For the
  team", "orphans", "quarantined" in headings or navigation; those words may appear in the detail tables with a
  one-line explanation.
- New knowledge pages: `/knowledge/asked` "Question atlas", `/knowledge/time` "Themes over time".
- Menu names settled on 6 Dec 2026 (audit A9a-02): "Timeline", "Explore hub" (eyebrow "The corpus in pictures"),
  "Analogies", "Instructions", "Stories" (the catalogues), "Highlights & notes", "Data files" (not "Open data": the files
  are for approved readers only), "About" (eyebrow "One body of teaching, fully connected"). One exception:
  `/today` and `/day/…` are headed by the date they show, under the eyebrow "On this day"; menu and tab say "On this day".
  "Embed" is out of the menu while embeds are on hold (the page and its address stay).

## Fonts
Inter (interface), Source Serif 4 (reading text), Fraunces (display), Noto Serif Devanagari and Noto Serif Bengali
(scripts; the Bengali face is fetched only on pages that show Bengali text). All bundled — no request to a font service.
