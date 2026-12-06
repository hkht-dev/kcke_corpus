# A5a — knowledge layer, part 1: hub, concept galaxy, concept and subject-area pages, review status

Reviewed commit `4274632bd`, production build on `http://127.0.0.1:4909`, 6 Dec 2026 00:34–02:00 UTC (interrupted
01:05–01:25 by the account limit); re-check of the newest commit `c2ee82182` on `http://127.0.0.1:4938` (see the end
of this section). `E` below = `S/agents/A5a`. Findings: `S/findings/A5a.jsonl` (A5a-01 … A5a-34; A5a-34 is outside my area).

## (a) What was checked

| Route | Widths × themes | Depth |
|---|---|---|
| `/knowledge` | 1440, 768, 375 × dark, light, sepia | every tile and figure against `manifest.json`, catalogue indexes, `asked/`, `top.json`; 74 distinct links followed (0 dead); wheel (hover, focus, Enter, Back); search with 13 inputs; Tab walk; WebGL off |
| `/knowledge/atlas` (+ `?c=`, `?view=list`) | 3 × 3 for three addresses | hover, click, drawer, Esc, wheel, drag, zoom buttons, reset, keyboard on the map, search + fly, related, concept page and Back, filters with counts against `top.json`, list (sort, keyboard, row, Back, show on map), 5 deep links, phone (Filters sheet, tap, pinch, swipe), tablet geometry, WebGL off |
| `/knowledge/concept/:id` | 3 × 3 for five addresses (top, mid, rare, id with diacritics, unknown) | 6 concepts compared field by field with their records; 15 statement → source links followed and Back; the verse chip beside a statement (mouse, keyboard, phone); typography measured against a purport and a letter; Tab walk with a focus-visibility test |
| reading pages → concept pages | 1440 and 375 | the "Knowledge layer" bar on a verse, a talk and a letter page opened and its concept chips followed (both builds) |
| `/knowledge/domain/:slug` | 3 × 3 for three addresses (largest, smallest, unknown) | all 34 subject areas compared with `domains/<slug>.json` at 1440 |
| `/knowledge/review` | 3 × 3 | every figure against `review.json` and `manifest.json`; details, "Show all", links, Tab walk; phone tables |

Scripts (all in `E/`, each writes a log and a JSON under `E/data/`): `matrix` run of the shared helper (117 loads,
`E/matrix/`), `cls_probe.cjs`, `hub_check.cjs`, `galaxy_check.cjs`, `galaxy_check2.cjs`, `concept_check.cjs`,
`domain_check.cjs`, `review_check.cjs`, `typo_check.cjs`, `links_check.cjs`, `extra_check.cjs`, `focus_check.cjs`
(superseded by `focus_check2.cjs`),
`chip_check.cjs`, `titles_check.cjs`, `recheck.cjs`, `recheck2.cjs`; data analyses
`dup_analysis.py`, `label_quality.py`, `link_integrity.py`, `verbatim_check.py`, `unit_concept_links.py`.
Screenshots: `E/matrix/*.png` (117), `E/shots/*.png` (211, about 90 of them small focus on/off pairs). Looked at by eye: about 35 (every screen at each
width at least once, each theme at least once per page type).
Shared results used: A11 smoke (`/knowledge`, `/knowledge/atlas`, `/knowledge/review`, one concept, one subject area:
ok in 3 themes × 2 widths) and behaviour tests (`14.4-concept` passes in all three runs); A10a crawl for inbound links.

**Newest commit (`c2ee82182`, BRIEF §10).** `src/features/kg`, `scripts/build_kg.py`, `scripts/qa` and `public/kg` are
byte-identical in it, and so are `docs/KG_PIPELINE.md`, `docs/DESIGN_RULES.md` and tracker rows 14.2–14.9; row 11.2
lost its 🔨 mark (text unchanged). Tried again on port 4938 (`E/recheck.log`, `E/recheck2.log`): the knowledge panel on
a talk page (3 of 29 chips lead to "Concept not found") and on a letter page (2 of 8, at 1440 and 375); four
statement → talk / letter links (talks land with the part in view, Back restores the scroll position); layout shift on
the hub, a concept page and a subject area (0.63–0.64, unchanged). Ten findings carry a `recheck` field (05, 06, 12,
13, 14, 15, 26, 27, 32, 34) — all "still present". Assumption: the coordinator's note for me named tracker row 5.3, which
is not one of my rows; I applied the instruction to row 11.2 (mine, and also changed) and quoted the new text of row
5.3 in finding A5a-07, because it states the same search limit for the site search.

**Outside my area (A5a-34).** The verse drawer opened from a concept page showed Cc. Madhya 2.76 under the chapter
title of Madhya 12. Followed up by script over the verse files (read only) and on the reading pages: 13 chapters of
Śrīmad-Bhāgavatam and Śrī Caitanya-caritāmṛta carry a chapter title that is not the book's own (the books' closing
lines, which are in the same files, say otherwise). The titles are wrong in the stage 3 mirror, that is, in the source
repository; the app shows them as h1 of the chapter, in the contents, the verse breadcrumb and the verse drawer.
Evidence: `E/data/chapter_title_mismatch.json`, `E/titles_check.log`, `E/shots/titles_*.png`. The reviewer of the
reading pages should confirm it and decide the severity.

## (b) Design rules R1–R12 in this area

| Rule | Result | Evidence |
|---|---|---|
| R1 width | pass | `<Page wide>` on all five pages (HubPage.tsx:68, GalaxyPage.tsx, ConceptPage.tsx:54–66, DomainPage.tsx, ReviewPage.tsx:59) and in the loading fallback (routes.tsx); title at x 44 at 1440 on all |
| R2 colour | pass | collections only through `bg-verses / bg-lectures / bg-letters / bg-books` and `<Stat tone>` (shared.tsx:94–98); kinds of concept use `--chart-1…3` + neutral with shapes (kgview.ts:59–62) |
| R3/R4 headings | pass | h1 through `PageHeader`; sections `.h-section` (shared.tsx:152); cards `.h-card` (HubPage.tsx:133,154,179); one h1 per page in all 117 loads. Naming slip: "domains" / "Domains" beside "subject areas" (A5a-23) |
| R5 cards | pass | `.card` / `tile = "card card-hover"` (shared.tsx:376) with p-4 / p-5 |
| R6 buttons | pass | one `btn-primary` per view: "Enter the galaxy" (hub), "Open concept page" (drawer), "Show N concepts" (Filters sheet) |
| R7 selected | pass | toggles use accent text on `accent-soft` (GalaxyPage.tsx:115,151); the count badge on Filters is solid accent (GalaxyPage.tsx:180) — small |
| R8 AI notice | pass, position fails | only `<KgNotice/>`, full or compact, on every screen with extracted content; but below the AI description on the concept page and off the first phone screen (A5a-01) |
| R9 measure / passages | **fail** | AI description in `.prose-reading` (the purport style); AI statements in "serif 16–17 px in cards", the style R9 gives to quoted passages (A5a-01, A5a-02) |
| R10 stat tiles | partly | `<Stat>` on concept, subject-area and review pages; the hub's seven headline tiles are hand-made (A5a-23) |
| R11 charts | **fail** | year chart with 1–4 bars on 16,689 of 28,068 concept pages and on Avatāra-tattva; hub wheel repeats the bar list and is not linear; histogram bands unequal (A5a-20) |
| R12 phones | partly | no sideways scroll anywhere; pills, tiles, zoom buttons, list rows 44 px; misses: drawer close 32 px, sheet toggles 34 px, select 32 px, relation-wheel nodes 19 px thick, canvas labels 11.5 px; at 768 the galaxy toolbar takes six rows (A5a-18, A5a-25) |

Names: h1 "Review status", "Knowledge hub", "Concept galaxy"; tiles "Views answered", "Processes"; no "orphans",
"quarantined", "Pipeline health", "Stage 3 → Stage 4", "For the team" in any heading or menu label of the area.
"Always Śrīla Prabhupāda" holds in the interface text and fails in the extracted text (A5a-11).

## (c) Accessibility notes
- Landmarks, one h1, named controls and labelled inputs on all 117 loads (0 unnamed controls, 0 unlabelled inputs).
- Search box: `role=combobox` with `aria-expanded`, `aria-controls`, `aria-activedescendant`; arrows, Enter, Esc work.
- Galaxy: the map is `role=application` with a spoken instruction; arrows pan, + / − zoom, 0 resets, Esc clears the
  selection (verified). Reached with Tab the map shows a ring (`focus-visible:ring-2`). The list view is the declared
  alternative but has 12,000 tab stops and no way past (A5a-19).
- Focus visibility, tested by picture (focused after a real Tab against blurred, 59 controls on the five pages, two
  runs): one control shows nothing — the "Domain" select in the galaxy toolbar (A5a-33). Tiles, pills and the two
  search boxes show focus by a 1 px accent border, everything else by the site's 2 px ring or (chart marks) by
  highlight and value line.
- Filters sheet on phones: `aria-modal`, focus stays inside, Esc closes, focus returns to "Filters".
- Charts: year bars and histogram bars are focusable `rect`s inside `svg role="img"` (no role of their own); the bar is
  highlighted on focus and the value shown, so focus is visible, but a screen reader gets an image with hidden
  children (A5a-24). The hub wheel adds 24 tab stops that repeat the list beside it; focus is shown by highlighting.
- Tab stops that cannot be skipped: year chart 12 (a concept page) to 24 (a subject area), relation wheel 23, hub
  wheel 24, confidence histogram 7 (A5a-33). Order is logical on all five pages (`E/data/focus_check2.json`, `order`).
- The verse chip beside a statement is a `span role="button"`: Enter or a click opens the verse drawer (modal dialog
  "Verse Cc. Madhya 2.76", focus inside, Esc closes, focus returns to the chip) — `E/chip_check.log`.
- Review status at 375: two tables scroll sideways inside boxes without `tabindex`, role or label (A5a-24).
- Contrast: nothing visibly weak in the three themes on the screenshots looked at; `text-faint` 11–12 px labels on the
  canvas legend are the weakest.
- Layout shift: 0.26–0.87 on load on every page of the area (A5a-15).

## (d) Figures measured (can be quoted)
- Digest on disk: `manifest.generatedAt` 2026-12-05T21:11:50Z from `zelarhq/kkce-kg-poc@4dae31fe…`; 102,170 concepts,
  539,856 mentions, 342,883 claims, 308,060 questions answered, 33,929 analogies, 39,746 processes, 34,084 views
  answered, 54,557 stories, 106,589 instructions, 84,125 citations; units read: 20,301 verses, 3,716 talks (of 3,854),
  6,538 letters (of 6,582), 402 book chapters. All of these are what the hub shows.
- Concepts: 4,000 on the map, 12,000 links, 17,251 searchable (≥ 3 mentions), 28,068 with a page (≥ 2 mentions),
  74,102 without a page. 11,856 of the 28,068 pages have no statements; 1,315 no related concepts; 6,447 descriptions
  and 455 statements end cut with "…".
- Dead chips: 43,089 of 295,587 concept chips in the unit digests (14.6 %); 19,753 of 30,957 units carry one or more.
- Source integrity: all 33,197 statement sources and 126,049 "appears in" sources resolve to existing units (0 missing).
  15 of 15 followed links open the right text; talk links scroll to the part; book links land 0.8, 2.7 and 12.5
  screens above the passage.
- Same name under several ids: records 2,641 groups / 6,757 ids (24.1 %); searchable 1,786 / 4,579 (26.5 %); map
  443 / 1,113 (27.8 %; 670 redundant points). Case-only id twins: 336 / 188 / 22 groups. Same name under another
  prefix: 1,459 / 995 / 255. Transliteration-key groups: 3,386 / 2,164 / 500.
- Labels with an un-diacriticised Sanskrit word: 798 of 28,068 (2.8 %); 517 names in more than one spelling.
- Statements that are the source's own words (sample of 3,000 verse statements): 9.0 % verbatim, 11.4 % near-verbatim.
- Statement choice: 336 of 339 concepts with ≥ 8 statements are alphabetical inside equal-confidence runs.
- Review data: 30,957 units in 60 status wordings (Pass with warnings 14,315 = 46 %; Passed self validation 12,029 =
  39 %); 138,533 of 342,883 claims flagged "senior review required" (40 %; letters 32,941 of 33,508 = 98 %); average
  confidence 89.7 %; 205,315 claims (60 %) at 90 % or more (bands: <50 47; 50–59 52; 60–69 658; 70–79 5,264; 80–89
  131,547; 90–94 153,289; 95–100 52,026). Reviewed by a person: nothing — and no field exists to record it.
- Typography: purport and letter text = Source Serif 4, 18 px, line-height 31.5 px; AI description on a concept page =
  the same; AI statements = Source Serif 4, 17 px; notice = Inter 12 px.
- CLS on load: hub 0.64 (1440) / 0.68 (768); galaxy 0.26 / 0.53 / 0.35; concept 0.60–0.63; subject areas 0.52–0.87;
  review 0.44 / 0.58. Two probe runs 47 minutes apart (`E/cls_probe_run1.log`, `E/cls_probe.log`): the 20 desktop
  loads agree to two decimals; 16 of 20 phone loads 0.23–0.90, 4 recorded none. At `c2ee82182`: 0.636 / 0.631 / 0.631.
- Galaxy geometry: map starts at y 470 (1440×900), y 638 (768×1024), y 332 (375×812; 341×402 px). Details sheet on a
  phone covers 52 % of the map. Touch: three synthesised one-finger swipes on the map scrolled the page by 0 px; the
  same swipe above the map by 185 px. Mouse wheel at the opening zoom: down zooms out to 0.7 and then scrolls the
  page, up zooms in.
- The "Knowledge layer" bar on reading pages is fetched within 1,600 px of the viewport: at y 15,708 of 17,237 px on
  the talk 730101_CONV_BOMBAY (1440), y 25,202 of 28,975 px at 375.
- Chapter titles (outside my area, A5a-34): Śrīmad-Bhāgavatam 214 chapters, 199 with a closing line that names the
  title; 178 equal, 11 small wording differences, 1 added subtitle, 9 different (343 verses). Śrī Caitanya-caritāmṛta
  62 chapters, 4 whose title contradicts the closing line (665 verses). Bhagavad-gītā As It Is 18 of 18 agree.

## (e) Not checked, and why
- The lock and the server side (plain build without sign-in): not in this area.
- Real touch devices: pinch and swipe were synthesised through the browser's debugging interface in Chromium; Safari
  on iOS was not available. Screen readers were not run (roles and names read from the DOM only).
- A correction to my own first attempts: on talk pages and long letters the "Knowledge layer" bar is fetched only when
  the reader comes within 1,600 px of it (`KnowledgePanel.tsx:37`), so scripts that waited for it without scrolling
  timed out (`E/extra_check.log`, `E/recheck.log`). After real scrolling it is there on both builds
  (`E/recheck2.log`); no finding.
- Whether My Atlas lists a bookmarked concept (A7b's area); the palette's search of concepts (A4a).
- Chapter titles of Śrī Caitanya-caritāmṛta beyond the four found: its closing lines describe the chapter instead of
  naming the title, so a mechanical comparison catches only titles with no word in common. The printed contents were
  not available on this machine; someone should read all 62 against the book.
- Only 6 of 28,068 concept pages were compared field by field (all 34 subject areas were); the rest by data scripts.
- The catalogues, unit view, panel, Question atlas and Themes over time are A5b's part; I touched them only where a
  link from them ends on my pages.
- Speed: no timings reported (shared machine).

## (f) Five best upgrade ideas (also findings A5a-27 … A5a-31)
1. **A reviewer's tool and a real review record** — verdicts by senior devotees stored per statement, folded into
   the digest, shown as "checked" on the page and counted on Review status. Start with the 138,533 flagged statements,
   ordered by topic.
2. **One entry per idea** — a reviewed merge table seeded by three mechanical rules (case-only twins, same name under
   another prefix, same transliteration key), with redirects; frees 670 places on the map.
3. **Search that knows every spelling and name** — transliteration-insensitive, with the aliases and Sanskrit labels
   the records already hold; shared with the ⌘K palette.
4. **The source sentence beside each statement** — the real words as a quotation with reference, the summary in plain
   type, and links that land on the sentence. Settles rule 7 on these pages for good.
5. **Tie concepts into the library** — person, place and dictionary pages, Themes over time, questions and search from
   every concept; a small page instead of "not found" for concepts mentioned once.
