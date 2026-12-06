# A4b — the corpus in pictures, the constellation, search by meaning

Reviewed: production build of commit `4274632bd` on `http://127.0.0.1:4908`; re-check of the changed parts (rails on
talk and letter pages, documents) at `c2ee82182` on `:4934` and in `S/src-new/`, `S/docs-r14/`. The explore pictures,
the constellation and the meaning page are byte-identical in both commits (checked with `diff -rq`).
38 findings: critical 0, high 1, medium 17, low 15, plus 5 ideas. Evidence folder: `S/agents/A4b/` (scripts `*.cjs`, results `*.json`, `shots/`, `matrix/`).

## (a) What was checked

- **Matrix of 14 addresses × 3 widths (1440, 768, 375) × 3 themes (dark, light, sepia)** = 126 loads with console
  errors, failed requests, sideways scroll, landmarks, unnamed controls, small targets, small text and layout shift
  (`matrix/matrix.json`, 126 screenshots). Result: 0 console errors, 0 failed requests, 0 px sideways scroll,
  landmarks present and no unnamed control on every load.
- **/explore** (hub, five headline numbers, six cards, corpus pulse), **/explore/atlas** (treemap, sunburst, list,
  Words/Items, zoom, breadcrumb, leaf, Back, Tab), **/explore/heat** (Bg., SB, Cc., Īśo, NoI; cantos; hover; click on
  cell, chapter number, uncited cell; legend; chapter list; top 25 and its scope; Back; reload; touch),
  **/explore/trends** (kinds chart with every legend switch, tooltip, click; three small charts; the panel; the table
  and its links), **/explore/flows** (diagram, hover, click, keyboard, matrix, reload), **/explore/words** (bubbles,
  list, links).
- **Constellation**: `/explore/constellation(/:id)` → redirect; `/constellation`, `/constellation/:kind/:id` for
  verse, person, place, talk, letter; code read in full; behaviour run `const.cjs`.
- **Search by meaning** `/meaning`: path through the menu (desktop; on phones 'Open menu' → Explore); the six example
  thoughts (each sets `?q=` and gives on-topic passages); ten everyday questions with their first three passages;
  empty, one word, common words, very long, diacritics / plain letters, Devanāgarī, markup, nonsense, off-topic;
  chips; show more; more like this; keyboard; `?q=`/`?kind=` deep link, reload, Back/Forward; where the three kinds
  of link land; "being prepared" (manifest missing, manifest answered as HTML); requests and bytes of the first
  load; the claims of the page, the tracker and `docs/SEM_NOTES.md` against `public/index/sem/manifest.json`;
  `scripts/sem/validate_sem.py` run read-only (ok). Comparison of six thoughts with `/search`.
- **"Close in meaning"** block: two verse pages and a prose chapter (4274632bd; absent there on talks and letters),
  two talks and two letters at 1440 and 375 px (c2ee82182, :4934): label, note, items, landing of links, Back,
  requests, layout shift, print; hidden when the index is missing.
- **Second runs in fresh contexts** for every defect (scripts `atlas2.cjs`, `heat.cjs` twice, `batch.cjs`,
  `final.cjs`); about 30 screenshots looked at (list in the findings' evidence).
- **Numbers against the index files** (three or more per chart): see (d).
- **Documents**: tracker rows 7.1–7.5, 2.4, 2.5, 6.4 (old and new), HANDOFF §2, §5–§7, `docs/SEM_NOTES.md`.

## (b) Design rules R1–R12 for this area

| Rule | Verdict | Evidence |
|---|---|---|
| R1 (one page header, one h1) | pass | every page has one h1 and the shared PageHeader (`matrix/matrix.json`: h1 list) |
| R2 (one colour per collection; kinds of talk from `TALK_KIND_COLOR`) | pass | Trends legend colours equal `TALK_KIND_COLOR`; atlas, flows, heat, meaning badges use the collection colours (`ui.tsx` KIND_META); `viz.tsx` still reads `--c-convo` for its palette (no new use seen on screen) |
| R3 (themes) | pass | all 14 addresses legible in dark, light and sepia (screenshots viewed) |
| R4 (typography of the texts) | pass | meaning excerpts are set in the reading serif as block quotations (`meaning2.json` card-anatomy) |
| R5 (states: loading, empty, error) | partly | /meaning has loading, empty (unknown words / too common), 'being prepared' and error states with 'Try again' (the error names a file and a status code); it has no 'nothing close' state; the pictures' loading state is too short and causes the jump (A4b-01); the constellation answers unknown ids and kinds in plain words |
| R6 (links and navigation) | fail | Flows canto links carry an anchor the book page ignores; atlas/heat state not in the address; /search does not link to /meaning |
| R7 (keyboard and focus) | partly | Flows blocks, treemap tiles, constellation list, meaning results: reachable with visible ring; sunburst arcs: no indicator; heat cells and word-bubble focus: weak or none |
| R8 (only `<KgNotice/>` for the knowledge layer) | n.a. / pass | no knowledge-layer content on these pages; /meaning shows texts only and carries no AI notice in its main area |
| R9 (wording: plain, exact, diacritics) | partly | labels and diacritics are right ("Śrīmad-Bhāgavatam", "Cc. Ādi"); excerpts of scattered sentences can change the sense (meaning finding); "Search by meaning" promises more than it measures |
| R10 (performance: holds still) | fail | CLS 0.23–0.89 on all pictures and the constellation; /meaning 0–0.04 |
| R11 (charts: title, unit, legend, linear, ≥ 5 marks, telling state) | pass with notes | atlas, heat (log steps, stated in the legend), trends, flows carry title, unit and legend; words: 93 of 160 bubbles unlabelled, labels to 8 px |
| R12 (phones: 44 px, text ≥ 12 px, one-row toolbars) | partly | no sideways scroll anywhere; heat canto picker wraps to three rows; table links, flow blocks, bubbles, one summary under 44 px; treemap tile text 10.5–11.5 px |

## (c) Accessibility notes

- Landmarks, one h1, named controls: fine on all 14 addresses. Charts carry `role="img"` with an `aria-label` that
  states the numbers (pulse: "3,705 talks, 6,532 dated letters, peak 1976 …").
- List alternatives exist for: atlas (ranked list), heat (chapter list, top 25 — not per verse), trends (figures
  table), flows (matrix), words (list of thirty), constellation (list beside the graph with one button per item).
- Missing or weak: focus on sunburst arcs (none), on word bubbles (opacity only); heat cells (pointer only);
  small targets on phones (see finding).
- /meaning: the search box is labelled, results are `article`s with a heading each, the status line is a polite live
  region, ↓ ↑ Esc and "/" work, focus rings are visible on results and chips. The search box has `autoFocus` on every
  load (on a phone the keyboard may open over the examples; not testable headless).

## (d) Figures measured

- Layout shift per address (min–max over three themes): see A4b-01. /meaning 0–0.04.
- Heat: Bg. 653 entries · 428 cited · 7,381 citations; SB canto 1 779 · 320 · 5,648; canto 7 676 · 142 · 2,601;
  Cc. Ādi 2,253 · 69 · 339; Īśo 19 · 8 · 37; NoI 11 · 4 · 43 — all equal `citecounts.json`. Top: SB 1.1.1 564,
  SB 7.5.31 447, SB 1.2.6 389; Gītā: Bg. 7.1 315, Bg. 2.13 163, Bg. 18.66 161.
- Trends: Classes 2,202, Room conversations 727, Morning walks 515, Initiations 95, Interviews 51, Other 115
  (= 3,705); 1966 120, 1973 412, 1976 703 (peak), 1977 388; letters 1970 685; words 1975 1,915,915 — all equal the
  index (recomputed in `expected_years.json`).
- Flows: Class 15,570, Verse purports 4,279, Books 841, Room conversation 817, Morning walk 730, Initiation 319,
  Letters 248; Bg. 7,381, SB 14,285, Cc. 1,374, Īśo 37, NoI 43; total 23,120 — equal to the index.
- Gītā references: in the talk texts 21,154, in the reference fields 4,016 (`bg_undercount.json`).
- Hub: Verses 20,301, Talks 3,705, Letters 6,582, Book chapters 402, Words 19.3M — equal to `stats.json`.
- Meaning index: 52,821 passages (20,301 verse, 23,773 talk parts, 6,582 letters, 2,165 book passages), 286 files,
  23,533,551 bytes; opening the page: 6 requests, 4,987,455 bytes raw = 3.03 MB gzip; first thought: + 8 posting
  files 501,822 bytes and 4 talk files 1,229,152 bytes (raw); scoring time shown 4–108 ms.
- Measured claims: question test 38.65 % vs 36.81 % (lexical half alone 38.57 %), other-words test 21.3 % vs 18.5 %
  (won 18, lost 4) — manifest, page, tracker and notes agree.
- Ten everyday questions: 4 good, 4 partly, 2 poor (first three passages; `meaning1.desktop.json`).
- "Close in meaning" block: 8 items on every page tried (2 verses, 1 prose chapter, 2 talks, 2 letters); 3 requests,
  1.47–1.50 MB raw (about 0.34 MB gzip) on first use; layout shift 0–0.0014; rows 51–87 px at 375 px.
- Where results land: talk result → its part at the top of the window; book result → top of the page, the sentence
  9,696 px down (of 23,984); verse result → top, the sentence at 1,164 px (of 3,603).
- Citations of single verses, talks whose text carries the reference vs talks whose reference fields carry it:
  Bg. 2.13 549 / 24, Bg. 18.66 753 / 24, Bg. 7.14 360 / 9, SB 1.1.1 393 / 394 (`bg_verses_text_vs_fields.json`).
- Raw link markup '[[bg/6/4|[Bg. 6.4] ]]' in the book files: 530 places in 75 chapters (`raw_markup_books.txt`).
- Pulse on the home page: 1975 = 564 talks + 790 letters; the timeline for 1975 says 1,354 (equal).

## (e) Not checked, and why

- The live site (signed-out only; nothing of this area is visible without a pass).
- Real phones and real screen readers; the on-screen keyboard with `autoFocus`; `prefers-reduced-motion`.
- Firefox and Safari (Chromium only); printing of the pictures.
- Constellation at 375 px by behaviour test (screenshots only); canvas re-centre by touch.
- "Topic trends" and "most-cited verses" on the Trends page: neither exists there (most cited is on the heat page).
- Heat: a tap on an uncited SB or Cc. cell at 375 px (by the code it opens the chapter; not reproduced by touch).
- Relevance beyond ten questions; the builder's test set was not re-run (figures taken from the manifest; the
  validator was run and passed).
- Constellation: re-centring by a click on a canvas node (the script found no tooltip while scanning a three-node
  graph; re-centring from the list, which does the same navigation, works); the in-page "Back" button was not pressed;
  drag and zoom of the canvas; behaviour at 375 px (screenshots only).
- The pictures under an active time lens (the pulse dims the years outside the lens by code; not exercised).
- The phone menu's entry "Search by meaning" was seen in the list (present), not tapped.
- `?like=` addresses of /meaning: one address by screenshot (`/meaning?like=verse:BG_2_13` shows the block for Bg. 2.13); no behaviour test.
- The error state of /meaning was provoked once (posting files answered with 500); a failing excerpt source could not
  be provoked reliably (the build's service worker fetched the file past the test's interception).
- Sepia and light were looked at for every address of the area at 1440 px and for part of them at 375 px
  (about 35 screenshots viewed out of 150).

## (f) Five best upgrade ideas (also as `idea` findings)

1. A map of the corpus by meaning as a seventh Explore picture — its data is already generated and unused.
2. One search with two answers: "Close in meaning" under word-search results, and a hand-over when word search
   finds nothing.
3. Open the talks behind every citation picture and filter by year ("who quoted this verse, when") — after the
   citation counts include the references written in the transcripts.
4. Every picture state as a link (zoom, scripture, canto, view) with "copy link to this view".
5. Arrive on the sentence: carry the matched sentence in the link and mark it on verse, talk, letter and prose pages.
