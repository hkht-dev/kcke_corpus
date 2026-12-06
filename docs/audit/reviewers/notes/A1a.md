# A1a — Reading: library, chapters, the verse page, compare, prose books, the verse drawer, print

Final notes, 6 Dec 2026, about 02:30 UTC. Reviewed: production build of commit `4274632bd` on `http://127.0.0.1:4901`
(Chromium through Playwright, headless, one browser at a time). Tracker rows 1.1, 1.4, 1.6, 2.1, 2.2, 2.3, 2.6, 9.3, 11.7.
All nine rows are byte-identical in the newer trackers (`S/src-new/…` = `c2ee82182`, `S/docs-r14/…` = `1814c1f3c`), and the
reading pages are not among the changed files, so the verdicts hold for the newest version.
Result files: `S/findings/A1a.jsonl` (30 findings: high 2, medium 7, low 21; of the low ones 5 are ideas),
`S/matrix/A1a.jsonl` (9 rows: 6 partly, 3 works, none "not checkable"), `S/connections/A1a.jsonl` (8 route patterns + the verse drawer). Evidence paths below are
inside `S/agents/A1a/`.

## (a) What was checked

**Page matrix** — 22 addresses × 3 widths (1440, 768, 375) × 3 themes (dark, light, sepia) = 198 loads, each with a
screenshot and a record (`matrix_main/matrix.json`, `matrix_main/<name>.<width>.<theme>.png`):
`/read`; `/read/BG`, `/read/SB`, `/read/CC`; `/read/BG/BG_2`, `/read/SB/SB_1_02`, `/read/CC/CC_ADI_01`, `/read/ISO/ISO` (the longest chapter, `/read/CC/CC_MADHYA_20`, in `t3b`);
`/verse/BG_2_13`, `SB_1_02_006`, `CC_ADI_01_001`, `ISO_01`, `BG_1_16` (texts 16–18), an unknown verse (`/verse/XX_9_9`); `/compare/BG_2_13`,
`/compare/BG_2_05` (no talk); `/books`, `/books/BBD`, `/books/KRSNA`, `/books/BBD/BBD_CH01`, the title-only page
`/books/BBD/BBD_TITLE`, an unknown chapter (`/books/BBD/NOPE`).
Result: no sideways scroll on any load, exactly one h1 and one `main` on all 198, no control without a name, no input
without a label, no image without alternative text, no page error, and no console message except the expected
"failed to load" for the file of the deliberately unknown prose chapter (9 loads).

**Behaviour scripts** (each writes a log and a JSON file in `out/`; screenshots in `shots/`, 87 files; PDFs in `pdf/`):
| Script | Subject | Log |
|---|---|---|
| `t1_layers.cjs` | five layer switches and their memory, Study / Focus / Recitation, arrows and buttons, older id forms, unknown ids | `out/t1.log` |
| `t2_hub.cjs` | "Where this verse is discussed" counts against the index files, year bars, related verses, `#p` anchors, copy-link, bookmark, markers | `out/t2.log` |
| `t3_chapter.cjs`, `t3b.cjs` | chapter page (minimap, saved place, Start over, j/k/e, Expand all, longest chapter), library and contents counts, prose books, compare | `out/t3.log`, `out/t3b.log` |
| `t4_drawer.cjs` | verse drawer: mouse, Enter, Space, Esc, backdrop, focus return, scroll lock, grouped texts, Bengali face, phone | `out/t4.log` |
| `t5_print.cjs` | print media and PDFs, fonts requested, reading size, theme memory, contrast, measure, reference and wiki-markup counts on screen | `out/t5.log` |
| `c1`–`c7` (`c1_confirm.cjs` … `c7_rules.cjs`) | second reproduction of every defect in a fresh browser context; deep links from inside the app; the scroll race; small targets; arrow keys on tabs; design-rule probes | `out/c1_r1.log` … `out/c7.log` |
| `c8_cls.cjs`, `c4_race.cjs r2` | at 02:29–02:31 UTC, machine at load 5: layout shift and the landing inside a chapter measured once more | `out/c8.log`, `out/c4_r2.log` |
| `cites.cjs`, `wiki.cjs`, `facts.py` | the app's own reference and clean-up patterns run over all 20,301 verse files and 402 prose files (read-only) | `cites_verses.json`, `cites_prose.json`, `wiki.json` |

About 46 screenshots and 3 PDF pages were looked at by eye. Shared results used instead of re-measuring: the A11 smoke
screenshots and behaviour reports (all tests of my rows pass on desktop ×2 and mobile; `1.1-arrows` is skipped on
mobile), the A10a crawl (who links to what), and the quiet-machine timings in `S/shared/perf/quiet_new.json`.

**What works (short list; details in the matrix file).** Layer switches and their memory; the three modes by button, `f`
and Esc; previous/next across chapter ends, grouped texts, līlā ends and the first and last verse of all five books;
redirects of older id forms; `#p3` anchors and copy-link; hub counts equal to the index for four verses; talk rows land
on their segment; the year filter; related verses equal to the index; compare (pick a talk, third talk, whole talks, all
kept in the address and after reload, one column on phones, honest messages for no talk and one talk); chapter page
(counts, minimap, saved place, Start over, keys, lazy "Expand all", the 400-row chapter); library and contents counts
equal to the manifest; 18 prose books with previous/next and explained title-only pages; the drawer by mouse and
keyboard; print from Study mode; fonts on demand (the Bengali face only where Bengali text is shown, no request to
another host); themes and reading size kept after reload.

## (b) Design rules R1–R12 (`docs/DESIGN_RULES.md`) on the reading pages

| Rule | Verdict | Evidence (one line) |
|---|---|---|
| R1 width | pass | Verse, chapter, prose chapter and contents pages share one container: 1,104 px at 1440, 720 at 768, 343 at 375; compare is wide (1,352–1,400 px) as the rule lists it; text keeps its own measure (656 px). `out/c7.log` |
| R2 colour | pass | All five scripture books use the verses colour; no per-book colour on `/read`, the heat maps or the chapter minimap; selected states use the accent only. By eye on `matrix_main/read.*`, `book-*.png`; `out/c7.log` |
| R3 / R4 headings and labels | pass, small deviations | One h1 on all 198 loads. Section headings without `.h-section`: "Close in meaning" (verse and prose pages), "How often each chapter is cited" (`/read/BG`), the two column titles of compare. The chapter page uses `.eyebrow` for the 71 verse labels of its rows (the rule keeps `.eyebrow` for above a title). `out/c7.log` |
| R5 cards | pass (by eye) | Cards on `/read`, `/books`, the hub and "Often quoted together" look alike in padding, radius and shadow in all three themes; nothing hand-made seen. Not measured class by class. `matrix_main/read.*.png`, `books.*.png`, `shots/t2_*.png` |
| R6 buttons | pass | No `.btn-primary` and no hand-made accent button in `main` on ten probed reading pages; the drawer has exactly one primary action ("Open full verse"). `out/c7.log` |
| R7 selected state | pass, one deviation | Mode switch and compare switch: accent text on the soft accent ground (rgb 246,185,76 on rgb 51,39,15). The selected tab of the verse hub is ink on a transparent ground, not the `.tab` look. `out/c7.log`, `shots/t2_hub_BG_2_13_desktop.png` |
| R8 AI notice | pass (presence only) | The knowledge bar under a verse is closed by default and shows counts only; its section is named "Knowledge layer — AI-extracted, pending review" and the compact notice is visible as soon as it is opened. No AI text appears inside the verse, translation or purport. Details belong to A5b. |
| R9 measure | pass | Purport and prose text: 656 px wide at 18 px, 72–73 characters per line at 1440 and 768, 36–37 at 375. The size of quoted passages in the "Close in meaning" cards was not measured. `out/t5.log` |
| R10 stat tiles | pass | Figures are `<Stat>` tiles with the number in ink: 11 on `/read`, 23 on `/read/BG`, 18 on `/books`, 4 on `/books/BBD`, 4 on a verse page, 2 in a chapter header. `out/c7.log` |
| R11 charts | pass | Hub chart "Citations by year" has a title and labelled bars: 11 marks for Bg. 2.13, 8 for Īśo 1, and is left out for Cc. Ādi 1.1 (one talk); heat map and minimap carry a legend with labelled steps. `out/t2.log`, `out/c7.log` |
| R12 phones | **fail in part** | Finding A1a-22: heat-map cells 16×16 px, verse label links 18 px high, copy-link 34×16, Save 78×42, year labels 11 px (allowed for chart ticks). The chapter strip (44×44), the drawer buttons (44) and the mode switch pass; toolbars take one row. `out/c5_r1.log` |
| Ruling D32 (stage 4 marker) | pass (presence only) | One quiet line at the foot of the text: "Knowledge file: extracted · 21 concepts · File and status" on a verse, "Knowledge files: extracted · 3 parts · Files and status" on a prose chapter. Details belong to A6a. |

## (c) Accessibility

- **Focus is not kept inside the two modal surfaces.** The focus / recitation sheet is announced as a modal dialog but
  focus stays on the hidden page behind it (A1a-02); the verse drawer has no focus trap, Tab walks into the page behind
  (A1a-16). A `trapTab` helper already exists in `src/features/shell/dom.ts`.
- **Arrow keys on tabs change the verse** (A1a-23): with focus on a tab of the verse hub, ← and → open the neighbouring
  verse; on the canto tabs of `/read/SB` the arrow keys do nothing. The keyboard guard `isWidgetTarget` does not know
  tab lists; a shared `Tabs` component with roving focus exists in `src/components/ui.tsx`.
- Good: one h1 and one `main` everywhere; every control has a name; a linked reference is a `role="button"` that opens
  with Enter and Space and shows a 2 px focus ring; closing the drawer returns focus to the reference; Esc closes the
  drawer and the modes; the script lines carry `lang`; the page keys are ignored inside the Layers menu and the drawer
  and with Ctrl held.
- Contrast of nine text/ground pairs on the verse page, per theme: dark — text 17.09 : 1, labels 5.86; light — text
  17.26, labels 5.28, word-for-word term 5.17 (the lowest); sepia — text 12.38, labels 5.42. All above 4.5 : 1.
- Reduced motion is honoured (smooth scrolling is switched off); with it the mis-landing of A1a-21 does not occur.
- Touch targets below 44 px on phones: A1a-22.
- Not done: no real screen reader was run; roles, names and focus were inspected, not speech output.

## (d) Measured figures

- **Counts shown = counts in the data.** `/read`: 653 / 8,259 / 11,359 / 19 / 11 verse files = 20,301. `/read/SB`: 10
  cantos, 214 chapters; `/read/CC`: 3 līlās, 62 chapters; `/read/BG`: 18 chapters, 7,381 citations. `/read/BG/BG_2`:
  71 rows = 72 verses, 1,043 citations. `/books`: 18 books; "334 chapters" there against "402 chapters" on `/read`
  (402 = files, A1a-14). KRSNA: 97 rows (89 chapters, 4 other sections, chapter 86 in 5 parts).
- **Hub.** Bg. 2.13: 24 talks, 4 letters, 8 book chapters, 39 purports = 75 places; 112 talk passages; "Cited 163×".
  SB 1.2.6: 212 / 6 / 3 / 16; 364 passages; 389. All equal to `public/index/xref/*.json` and `citecounts.json`.
- **References** (the app's own pattern over all verse and prose files): 5,461 become links (row 2.3 says 5,404),
  4,953 reach a verse, 508 open "not found" (A1a-10).
- **Wiki markup**: 2,684 pieces in 1,550 verse files, of which 1,227 are printed raw in 811 files; prose: 538 pieces in
  88 files, 291 raw in 75 chapters (A1a-01).
- **Longest chapter** (`/read/CC/CC_MADHYA_20`): 400 rows, 6,894 DOM nodes, 130,936 px high, no sideways scroll.
- **Landing on a verse inside a chapter** (A1a-21): 16 of 19 arrivals through links inside the app were off by more
  than 12 px, 9 of them by more than 150 px; all 9 direct loads and all 5 arrivals with reduced motion were exact.
  Repeated with the machine at load 5: 5 of 5 "Read in chapter" arrivals off (42–54 px for three verses, 97 px short
  for Īśo 10, 948 px too far for Cc. Madhya 20.350); 5 of 5 exact with reduced motion. It is not an effect of the load.
- **Reading size** 100 → 115 %: purport 18 → 20.7 px, translation 21.12 → 24.29, transliteration 20.8 → 23.92, script
  24 → 27.6, word-for-word 16.32 → 18.77; kept after reload.
- **Print** (print media, A4 PDF): verse 3 pages, chapter Bg. 2 28, prose chapter 8, a book's contents 3, a Cc. verse 2;
  from focus or recitation mode the page is empty (A1a-19).
- **Layout shift.** In my matrix (machine under load, so loading states were painted): `/read` 0.22 at 1440 and 0.58
  at 768; `/compare/BG_2_13` 0.09–0.60; `/compare/BG_2_05` up to 0.55; `/verse/BG_1_16` 0.14 at 375; the unknown verse
  0.20–0.38; the title-only page 0.16–0.35; the unknown prose chapter 0.23–0.43; `/books` 0.10 at 768. Verse, chapter
  and contents pages: 0–0.0002.
  Repeated by me with the machine at load 5 (two fresh contexts each, `out/c8.log`): `/read` 0.0001 and 0.219 at 1440,
  0.58 twice at 768; `/compare/BG_2_13` 0.18 twice at 1440, 0.29 and 0.17 at 768; `/compare/BG_2_05` 0.009 and 0.20;
  the title-only page 0.17 twice; the unknown verse 0.20 twice; `/verse/BG_2_13` 0; `/verse/BG_1_16` at 375: 0 twice
  (so that one shift belongs to a slow load only). The shared quiet run (`S/shared/perf/quiet_new.json`) agrees:
  `/read` 0.0001 / 0.2189 / 0.0001, verse and chapter pages ≤ 0.0001. A1a-03 stays, as medium.
- **Speed** (quiet machine, shared figures, not mine): usable after 433 ms on `/read`, 494 ms on `/read/BG/BG_2`,
  407 ms on `/verse/BG_2_13`, 427 ms on `/verse/CC_ADI_01_001`; slow 4G with CPU ×4 at 375 px: `/verse/BG_2_13` first
  content 2.1 s, usable 5.5 s, 62 requests, 1,320 KB. My own timings were taken under load and are not used.

## (e) Not checked, and why

- Safari, Firefox and real phones or tablets — only headless Chromium is installed.
- Printing on paper — print media and PDF only.
- High contrast, forced colours, reduced transparency; a real screen reader.
- Anything that needs an account: synced bookmarks, notes and reading places (no sign-in, by the rules). "The reading
  place is browser-only" (row 1.4) was therefore seen only as a browser store.
- The knowledge panel's content and the stage 4 marker's target pages — presence only; details are A5b's and A6a's.
- Letter and song anchors of row 9.3 — other areas; talk segments were reached only from the hub and from compare.
- The Display menu itself (row 1.6) — only its effect on the reading pages.
- The live site and the locked copy on `:4874` — not this area's task.
- The newest builds (ports 4931–4938) were not opened for the reading pages: brief §10 and §11 state that these pages
  are byte-identical; the document statements (findings 01, 13, 14, 24) were compared with the newer documents.
- Not every one of the 20,301 verses was opened: statements about the whole corpus come from running the app's own
  patterns over the files, confirmed on screen for a sample (five pages for the wiki markup; the one chapter with the
  garbled Sanskrit).
- "ṁ/Ṁ in none of the bundled faces" (open point of row 1.1) was not re-measured.
- Checks that passed were run once; only defects were reproduced a second time in a fresh context.
- `/compare` and `/read` under a throttled network (the shared quiet run throttles only `/verse/BG_2_13`).

## (f) Five best upgrade ideas (also filed as `idea` findings)

1. **A1a-25 — Recitation through a chapter, and the mode remembered.** Recitation and focus end at every verse and are
   forgotten on reload; let the sheet run on to the next verse and keep the chosen mode.
2. **A1a-26 — Choose two talks in the hub and compare them.** Compare can only be entered by one link on the verse page;
   a "compare" tick on the hub's talk rows (and a link from a talk page) would connect it.
3. **A1a-27 — "Copy with citation" for any selected passage, and paragraph addresses in prose chapters.** The verse page
   has both; prose chapters and purport passages have neither, which is also why citations cannot point into a chapter
   (A1a-09).
4. **A1a-28 — Unresolved references as a work list with an honest message.** The 508 references that open "not found"
   and the reference forms that are never linked (A1a-10, A1a-11) could be listed for the editors, and the panel could
   say what is known instead of a misleading reason.
5. **A1a-29 — The address follows the reading place; prose chapters get the same keys and memory.** In a chapter the
   address never carries the verse being read; prose chapters have no ← →, no `j`/`k` and no remembered place.

## Assumptions and notes for the orchestrator and neighbours

- **A1a-15** (15 garbled Sanskrit words, 14 different, in 14 quoted lines of "Beyond Birth and Death", chapter 1 — "as" has become "of", e.g. *tasmāt*
  printed as "tofmāt") is filed as `data` / high because the fault is in the source file, which this repository must
  not alter (the mirror is byte-identical to the source repository's file). By the brief's rule "sacred text shown wrongly" it may be graded critical; it has to be corrected in the
  source repository and brought in by the sync.
- **A1a-01**: the counts come from the app's own two clean-up patterns; other reviewers (talks, letters, search) may
  report the same markup in their areas — one fix in `RichText.tsx` and `Prose.tsx` covers the bracketed-label form.
- **A1a-21** has one cause that reaches beyond this area: `html { scroll-behavior: smooth }` makes the router's
  scroll-to-top an animation that competes with every in-page jump made right after a navigation (talk segments,
  letter and song anchors may be affected the same way). Worth one check on a quiet machine or a real device.
- For A5b: the knowledge bar on verse and prose pages carries the notice in its accessible name while closed; the
  visible notice appears only when it is opened.
- For the shell reviewer: on phones the tab-bar labels are 11 px (R12 allows 11 px only for chart ticks).
- The drawer is not part of the browser history: Back leaves the page instead of closing the panel (noted in the
  connections file, not filed as a defect).
