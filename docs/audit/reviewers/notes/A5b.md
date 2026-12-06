# A5b — knowledge layer, part 2

Catalogues (`/knowledge/browse`, six catalogues and their subject-area pages), the knowledge view of one text
(`/knowledge/unit/:kind/:id`), the knowledge panel and badge on reading pages, the Question atlas (`/knowledge/asked`),
Themes over time (`/knowledge/time`). Tracker rows 14.5, 14.6, 14.8, 14.10, 14.11 and my part of 14.9.
Reviewed commit `4274632bd` on port 4910; re-checks on the newest build (port 4935, `c2ee82182`) where §10 asks for them.
My rows are not in the lists of changed tracker rows; their text is the same in `S/docs-r14/`.
All evidence is in `S/agents/A5b/` (scripts `*.cjs`, `py/*.py`; results `*.json`; pictures `shots/`, `matrix/`).

## (a) What I checked

| What | Widths × themes | Script → result |
|---|---|---|
| Static load of 18 pages (browse; 6 catalogues; their largest subject area; unit page of a verse, a talk, a letter, a chapter; unit page without file): h1, title, notice, console, failed requests, sideways scroll, landmarks, small targets, layout shift, picture | 1440, 768, 375 × dark, light, sepia — 161 of 162 loads valid | `matrix/run.log`, `matrix/matrix.json`, `matrix/*.png` |
| Catalogues, interaction: totals against `public/kg`, subject area, text filter, source type, years, order, reload, open a source and Back, Clear filters by keyboard, Surprise me and `?pick=`, unknown pick, unknown area, odd input, source links | 1440 dark (questions, views answered, stories); 375 sepia (analogies, processes, instructions, questions) | `catalog.cjs` → `catalog.desktop.dark.json`, `catalog.phone.sepia.json`, `shots/cat-*.png` |
| Catalogues, data: every shard — totals, source links (0 dead of 63,959), cut-off entries, the name of Śrīla Prabhupāda, quoted spans against the stage 3 text, 20 random entries read against their source | — | `py/cat_links.py`, `py/quoted.py`, `py/spot.py` → `cat_links.json`, `cat_text_stats.json`, `quoted_spans.json` |
| Knowledge view of one text: four kinds, every count against the unit file, anchors, copy-link, export, file links, empty state, unknown id, unknown kind, script as id | 1440 dark, 375 light | `unit.cjs` → `unit.*.json`, `dl-*.json`, `shots/unit-*.png` |
| Panel on a verse, a talk, a letter, a chapter: arrival (closed / kept open × reading down / jump), keyboard, tabs, contents, links, print, absence; badge on `/letters` | 375 dark, 1440 sepia; badge and print also on port 4935 | `panel.cjs`, `badge.cjs`, `badge2.cjs` → `panel.*.json`, `badge.json`, `badge2.json`, `shots/panel-*.png` |
| Question atlas: tiles, five charts as filters, chips, search, order, keyboard, exchange link and Back, deep links, phone chart tabs, lens; wording of all 16,901 questions against the transcripts | 1440 dark, 375 light; Back and lens also on port 4935 | `asked.cjs`, `back2.cjs`, `lens2.cjs`, `py/asked_exact.py` → `asked.*.json`, `back2.json`, `lens2.json`, `asked_exact_stats.json`, `shots/asked-*.png` |
| Themes over time: three switches, tables, comparison (add, remove, sixth, Clear, Opening set), chart by keyboard, area card and Back, deep links, lens | 1440 dark, 375 sepia, 768 light (load and targets only) | `time.cjs` → `time.*.json`, `shots/time-*.png`, `shots/focus-time-chart.png` |
| Layout-shift sources, Back position in the catalogues, Knowledge menu, ⌘K palette, the three questions pages | 1440 dark, 375; Back and questions pages also on port 4935 | `extras.cjs` → `extras-cls.log`, `extras.json`, `extras.recheck.json` |
| Controlled Back position in the catalogues (six runs); links of one atlas card (concept chips and the exchange link; asker and place links read in the source, `AskedList.tsx:65,74`); which pages of the newest source link to the atlas | 1440 and 375, both builds | `back3.cjs`, `links2.cjs` → `back3.json`, `links2.json`; grep of `S/src-new` |

Pictures looked at by eye: 24 (browse, catalogues and unit pages in the three themes and widths; atlas filtered, atlas on a phone,
atlas with the lens, the comparison chart, its keyboard focus, the letters list).

Three first results turned out to be faults of my own scripts and are **not** findings: (1) “no badge on `/letters`” — the cards
are below the first screen; once they are in view the badge appears (27 badges for 27 files asked at 1440, 6 for 6 at 375, no
“not found” request, both builds). (2) “Back from the full knowledge view returns the reading page lower” — my click had scrolled
the page; with the link in view first, Back returns exactly (talk on both builds, verse, letter). (3) “No focus ring on the year
bars / the chart” — I had focused by script; by Tab the year bar has a 2 px solid ring and the chart a visible frame.
A fourth near-miss: small boxes of links whose hit area is widened on phones (see (c)).

## (b) Design rules

| Rule | Verdict | Evidence in this area |
|---|---|---|
| R1 width | pass | Browse, catalogues, subject-area pages, atlas and Themes are all 1,400 px wide at 1440 (`catalog.*.json` head.wide, `asked/time.*.json` pageW). The unit page's width was not measured. |
| R2 colour | not checked in depth | Source chips use the collection colours by eye; the six colours of the “Kind of talk” bars in the atlas were not compared with the five collection colours. |
| R3 / R4 headings and labels | pass, one remark | One h1 per page through the page header; the nav label differs from the h1 for four catalogues (A5b-10). |
| R5 cards | pass (by eye) | Cards and tiles have even padding in all pictures looked at; not measured. |
| R6 buttons | pass where counted | One primary button on the unit page; not counted on the other pages. |
| R7 selected state | pass (by eye) | Panel tabs, phone chart tabs, the three switches of Themes (radio groups) and the pressed bars share the accent-on-soft look. |
| R8 AI notice | pass, one remark | The one notice on all 161 loads and in every script; compact form in the open panel. Remark: closed bar and badge show no visible words (A5b-24). |
| R9 measure / quoted passages | **fail (low)** | Extracted wording in the serif 17 px look of quoted passages on atlas cards, story summaries, instruction titles (A5b-27). |
| R10 stat tiles | pass (by eye) | The four tiles of the atlas and “At a glance” on the unit page: number in ink, tone at the edge. |
| R11 charts | pass, one remark | Atlas charts and Themes charts have title, unit line and legend, linear scales; small multiples say “each small chart has its own scale”; lines differ by marker shape too. Remark: the year mini-bars in the catalogue toolbar (desktop) have neither title nor unit. |
| R12 phones | **fail (low)** | Catalogue filters fill 252 px before the first card (A5b-11); part pills of the unit page 28 px (A5b-20); small controls in the panel (A5b-25) and two in the atlas (A5b-26). Themes over time passes: its concept names and small curves have a hit area widened to 44 px. Text is 12 px or more on phones except chart ticks (11 px, allowed). |

## (c) Accessibility

- Keyboard: “Clear filters” in the catalogues; the panel (focus ring 2 px, Enter opens, arrows / Home / End move between tabs, focus
  stays on the tab, the address does not change, the page is not turned); atlas year bars (Tab reaches the first after 14 presses,
  2 px solid ring, Enter filters); Themes: radio groups move with the arrow keys, the add-a-concept box is a combobox, the chart is one
  tab stop with a visible frame, arrows read years and lines into a live region (“1977, 2,073 talk segments: … Selected: …”), Enter
  opens the concept, Escape leaves. Added, removed and “five at most” are announced in words.
- Names: the panel is a labelled section (“Knowledge layer — AI-extracted, pending review”); badges carry screen-reader text; every
  atlas bar has a full label (“1975: 3,664 questions, 3,316 with an answer point extracted, 348 with none”); remove buttons name what
  they remove. No unnamed control and no unlabelled input in the 161 static loads.
- Colour is not the only sign: outlined part of the year bars for “none extracted”; marker shapes on the comparison lines.
- Tables on Themes have a caption and header cells (48 column and 32 row headers). The box in which the wide table scrolls on a phone
  (810 px in 309 px) has no tabindex, role or label, so a keyboard user at a narrow width cannot scroll it; not verified at 768 px.
- Small targets on phones: see R12. Measured boxes do not show a hit area widened by a pseudo-element, so every small link was also read in the source: asker names (atlas) and concept names and small curves (Themes) are widened to 44 px and are not reported. Year mini-bars of the catalogue toolbar are 6 px wide (desktop pointer only).
- Not checked: screen readers, forced colours, reduced motion, 200 % zoom, Safari, Firefox, real phones.

## (d) Figures measured

- Catalogue totals in the data: questions 21,010 · analogies 11,929 · views answered 9,303 · processes 4,239 · instructions 9,590 ·
  stories 7,888 (as the row). Source links 63,959, dead 0. Chapter entries without a passage anchor 3,902. Quoted spans in AI text
  4,310, about one in five not in the source's words. 20 of 20 sampled entries faithful in sense.
- Unit files: verses 20,301 · talks 3,716 · letters 6,538 · chapters 402. “At a glance” equals the file on all four samples.
- Bare “Prabhupāda” / “Prabhupada”: 968 catalogue titles and 4,082 texts; 61,805 mentions in 10,409 of 30,957 unit files; 1,968 in the atlas files.
- Question atlas: 16,901 · 14,514 · 2,387 · 9,905 · 4,636 · 2,360 · 2,021 talks · 426 named people; 1975 + answer point + objection = 631;
  “krsna” = “Kṛṣṇa” = 2,131; lens 1972 → 1,262 (“Showing 1972 only · Clear”). Catalogues with the lens at 1972: 1,514 questions,
  497 stories, with the line “Time lens 1972-01 – 1972-12 · undated sources (verses, books) hidden · clear”. Both builds. Wording: 8,421 word for word from the transcript, 5,128 reworded, 358 turn codes.
- Themes over time: 22,948 segments of 3,716 talks, 6,416 letters; groups 10 / 6 / 12 and 4 / 6 / 14; 83 % → 44 %; 93 same-name concepts.
- Layout shift on load (sum of all shifts): at 1440 px browse 0.40, atlas 0.30, Themes 0.40 — the shared footer (A5b-17, A5a-15);
  page-own: unit page up to 0.75 (A5b-18), catalogues 0.003–0.08, atlas 0.006, Themes 0.003; on a phone atlas and Themes 0.
  Panel arrival at 375 px: 0.000 in 16 runs (largest 0.002).
- Back position: catalogues 3,200 → 5,630 (views answered, 1440, talk opened at #S05) and 3,200 → 5,386 (stories, 375, #S02), analogies exact (#S01); atlas 1,904 → 6,396
  (1440) and 3,208 → 7,931 (375); the same on port 4935. Panel → full view → Back: exact.
- Badge on `/letters`: 27 unit files for 27 badges on two further screens, 34 KB in all (about 1.3 KB a letter).
- Timings were taken on a busy machine and are not used; see `S/shared/perf/quiet_new.json`.

## (e) Not checked

- The static matrix did not reach the Question atlas, Themes over time, the unit page with an unknown id or kind (my run was stopped
  under load); these were covered by the interaction scripts at the widths and themes named above only — no light or sepia picture of
  Themes at 1440, no dark picture of the atlas on a phone.
- 768 px: static loads only, plus load and targets of Themes; no interaction at tablet width.
- Safari, Firefox, real phones, screen readers, forced colours, reduced motion, 200 % zoom.
- The locked live site (results of others are in `S/shared/live/`); nothing here needs sign-in to judge.
- Small-target sizes inside the panel, and the wording finding, were not measured again on the newest build: the panel's source and
  `public/kg` are byte-identical there. Print, the badge, both Back positions, the questions pages and the lens were run again on it.
- Whether a quoted span that is not word for word in the source is close to it or far from it: counted by script after normalising
  spelling and punctuation; a devotee should read a sample (A5b-01).
- R2 (colours) and the unit page's width (R1) as said in the table.
- Speed of the catalogues with a cold cache; the size of each shard on the wire.

## Smaller observations (no finding written)

- Atlas deep link with unknown values: unknown year, kind of talk, answer and order are dropped; unknown kind, theme and asker stay as
  chips (“Kind of question: <script>”, shown as text) with “0 questions of 16,901” — honest, slightly uneven.
- Themes: after removing the first line the address reads `?c=,Concept_…` (a leading comma; it works). The “five at most” message
  stays on the screen while another name is typed.
- The four tiles of the atlas keep the totals of the whole atlas while the charts and the list follow the filters and the lens.
- Catalogue review chips show raw near-duplicate labels (“jīva-tattva”, “jiva-tattva”); see A5a-09 and A5a-10 for the cause.
- The hub says 308,060 questions with “21,010 in the catalogue” (A5b-06).

## (f) Five ideas (also written as findings A5b-31 … A5b-35)

1. **Words of the source or summary — decided by the generator.** Compare every extracted line and quoted span with its source at
   build time; show real words as quotations with their reference and everything else as a labelled summary (A5b-31).
2. **“Questions this person asked”** on every person page, through `/knowledge/asked?who=` (A5b-32).
3. **One switch across the three pages about questions**, carrying the search text over (A5b-33).
4. **Join Themes over time to the rest**: concept page → its curve; a year of a curve → that year's talks and questions (A5b-34).
5. **A standing review sample**: 20 random entries per catalogue at every release, read beside their source, the figure published on
   Review status (A5b-35).
