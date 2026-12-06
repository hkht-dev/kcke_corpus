# A9b — accessibility of the whole app (WCAG 2.2 levels A and AA)

Reviewed commit `4274632bd` (build served at `http://127.0.0.1:4918`); pages touched by releases 11–13 re-checked on
the build of `c2ee82182` (port 4935) — see "Re-check" below. Tracker row: **10.3**. I reviewed only; nothing was
changed in the repositories. All scripts, logs, JSON and screenshots are in `S/agents/A9b/`; findings in
`S/findings/A9b.jsonl` (ids `A9b-NN`), matrix line in `S/matrix/A9b.jsonl`, connections in `S/connections/A9b.jsonl`.

STATUS OF THIS FILE: written while the last batches were still running — sections marked "(pending)" are filled in at
the end; everything else is final.

## (a) What was checked

| Check | Coverage | Script → evidence |
|---|---|---|
| Automated rules (axe-core 4.14.1; tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa; best-practice kept apart) | 79 smoke routes (no `/embed/*` frames) × 1440 px dark, light, sepia and 375 px dark = **316 runs**, 0 errors | `axe_batch.cjs` → `axe/<name>.<view>.<theme>.json`; `summarize_axe.py` → `axe_rules.json`; `contrast.py` → `contrast_groups.json` |
| Colour tokens | every text token on every surface token, three themes; control borders and focus ring at 3:1 | `tokens.py` (table in section d) |
| Structure | h1, heading order, main, nav names, lang, tables, lists, live regions, ids — 79 routes | same records (`page.*`), `structure.py` |
| In-app navigation | 15 route pairs: title, focus, live regions, scroll, Back | `nav.cjs` → `nav.json` |
| Keyboard | skip link, 60 Tab stops + 14 Shift+Tab, indicator classified and pixel-checked, covered by sticky/fixed parts, mouse-only clickables: **63 page types at 1440 px dark**, 14 at 375 px, 3 at 768 px, 4 in light and 4 in sepia | `keyboard.cjs`, `kbd_summary.py` → `kbd/*.json`, `shots/focus/` |
| Dialogs and overlays | 14 tests: ⌘K palette (3 ways in), shortcuts overlay, Display menu, mega-menu, time lens, phone menu sheet, verse drawer (verse page, talk page, phone), share card, Focus mode, highlight toolbar; + sing-along, single keys (run 2) | `dialogs.cjs`, `shortcuts.cjs` → `dialogs.json`, `shortcuts.json`, `shots/dialogs/` |
| Pictures (canvas / SVG / WebGL) | 22 pages: name, description, table or list alternative, focusable marks, keyboard use | `pictures.cjs` → `pictures.json`, `shots/pictures/` |
| Reduced motion | 11 pages, with and without the preference: running animations, canvas pixels 1.5 s apart, the footer "Top" button | `prefs.cjs motion` → `motion.json`, `shots/motion/` |
| Forced colours | 12 pages (11 at 1440, verse at 375): selected states, borders, legends, focus | `prefs.cjs forced` → `forced.json`, `shots/forced/` |
| Reflow, text spacing, small text | 79 routes at 375 px (text under 12 px; WCAG 1.4.12 overrides) and 320 × 640 (reflow) | `reflow.cjs` → `reflow/*.json`, `shots/reflow/`, `shots/spacing/` |
| Target size | 79 routes at 375 px, real hit area (element + `::after` touch areas) | `targets.cjs` → `targets/*.json` (pending) ; axe `target-size` |
| Reading aids | font-size control at 80 / 100 / 150 %, line length, word-for-word preview by mouse and keyboard | `pictures.cjs` (`reading_size`, `word_for_word`) → `shots/reading/` |
| Non-text contrast | form-control boundaries and selected states, 9 pages × 3 themes | `nontext.cjs` → `nontext.json` (pending) |

Screenshots looked at by me (about 30): forced colours ×5, focus crops ×5, dialogs ×5, pictures ×3, reading ×2, reflow and
spacing ×3, plus the crops named in the findings.

## (b) Design rules R1–R12, as far as they touch accessibility

| Rule | Verdict for my area | Evidence / finding |
|---|---|---|
| R1 width | not my area (no accessibility effect seen: no page scrolls sideways at 320 px) | `reflow/*.json` |
| R2 one colour per collection | Colours as text pass 4.5:1 on bg/surface/raised in all themes; they fail on their own 15 % tint in light (4.40:1) and when dimmed with opacity (3.7:1). Charts do not rely on colour alone where checked (galaxy uses shapes, tables or labels elsewhere); forced colours remove legend swatches. | A9b-10, A9b-11, A9b-18 |
| R3 / R4 headings and labels | One h1 on 79 of 79 pages, no skipped level except h1 → h3 on five knowledge pages. `.label` is 11 px (below R12). | A9b-22, A9b-24 |
| R5 cards | Card links show focus by a border/ring change (visible, 8:1); cards nest a second link 16 px high over the card link. | A9b-13 |
| R6 buttons | `.btn` keeps the global focus outline. Hand-made buttons drop it: bookmark "Save" (1.14:1) and 10 select pills (nothing). | A9b-06 |
| R7 selected state | Selected = accent text on `--accent-soft`: readable (`--accent` passes on it), but the count in `--faint` on it is 4.36:1 (dark), and in forced colours the selected state disappears completely. | A9b-11, A9b-18 |
| R8 AI notice | `<KgNotice/>` text is present on knowledge pages; "Knowledge layer" eyebrow of the panel is dimmed to 2.46:1 (light). On /knowledge/questions focus is put into the question field on load, past the h1 and the notice. | A9b-10; note in (c) |
| R9 measure | Purport measure 656 px = 72 characters per line at 100 %, 48 at 150 %, 92 at 80 %. | `pictures.json` (`reading_size`) |
| R10 stat tiles | no accessibility problem found (numbers are text). | — |
| R11 charts | Every chart checked has a name; most have a table or list. Gaps: focusable marks inside `role="img"`, role-less focusable bars, mouse-only cells (documented in the tracker), 160 Tab stops in one bubble chart. | A9b-14, ideas |
| R12 phones | **Not met.** Text under 12 px on every phone page (tab-bar labels 11 px, "AI" badge 10 px). Controls under 44 px: figures in (d). | A9b-24, A9b-13 |

## (c) Accessibility notes — verdict per WCAG guideline group

"Fails" lists findings; "not checkable" means it needs a person with a real screen reader (NVDA, JAWS, VoiceOver,
TalkBack) or a real device — I could only read names, roles and states from the page.

| Group | Verdict | Notes |
|---|---|---|
| 1.1 Text alternatives | **Pass with slips** | 0 images without alt on 79 pages; every canvas/SVG chart checked has a name, most a data table (often sr-only) or list. Slips: focusable marks inside `role="img"` (A9b-14). What a screen reader actually reads from the long chart labels: not checkable. |
| 1.2 Time-based media | Not applicable | No audio or video is played by the app (talks are transcripts). |
| 1.3 Adaptable | **Fails (low/medium)** | One h1, one main, named navs, lists and table headers are right. Fails: pipeline tables' ARIA structure (A9b-15), heading jumps / uncaptioned tables / duplicate id (A9b-22). 1.3.4 orientation: no lock found. 1.3.5 input purpose: no personal-data fields in the reviewed build (sign-in is by provider button). |
| 1.4 Distinguishable | **Fails** | 1.4.1 links by colour alone (A9b-16); 1.4.3 contrast (A9b-09, A9b-10, A9b-11); 1.4.4 resize: pass (no `maximum-scale`, 200 % works); 1.4.10 reflow: pass with slips (A9b-23); 1.4.11 non-text contrast: control borders 1.2–1.9:1 (pending A9b-27), focus indicator (A9b-06); 1.4.12 text spacing (A9b-23); 1.4.13 hover/focus content (A9b-21, mega-menu pending A9b-25). |
| 2.1 Keyboard accessible | **Fails (Level A)** | Everything reachable except what the tracker already lists (highlight toolbar, timeline dots, heat cells, constellation nodes — confirmed) and scrolling code blocks (A9b-17). No keyboard trap. 2.1.4: single-key shortcuts cannot be turned off (A9b-07). |
| 2.2 Enough time | **Pass with a slip** | No time limits. 2.2.2: globe rotates and the home hero animates until touched; stop only through "Flat map" / a place / OS setting (pending A9b-26). |
| 2.3 Seizures | Pass | Nothing flashes. (2.3.3 is AAA: reduced-motion gap A9b-20.) |
| 2.4 Navigable | **Fails** | Skip link first on 60 of 63 page types and works (the other three put focus in the search field on purpose). Titles change on every navigation. Fails: 2.4.3 focus order in modal overlays (A9b-01, -02, -03) and after navigation (A9b-08); 2.4.7 focus visible (A9b-06); 2.4.11 focus not obscured (A9b-04, A9b-05). |
| 2.5 Input modalities | **Fails** | 2.5.3 label in name on every page (A9b-12); 2.5.8 target size (A9b-13); 2.5.7 dragging: every drag has a button or key alternative (time-lens sliders + presets + year buttons, timeline pan/zoom buttons, galaxy keys, globe place list) — pass; 2.5.1/2.5.2/2.5.4: nothing found. |
| 3.1 Readable | **Fails (AA)** | `<html lang="en">` everywhere; verse, chapter, śloka, dictionary pages mark Sanskrit/Bengali; talks, compare, songs, Q&A do not (A9b-19). |
| 3.2 Predictable | Pass | No change of context on focus or input found; navigation is consistent. (Focus put into the question field on /knowledge/questions on load: by design, but it skips the AI notice.) |
| 3.3 Input assistance | Pass (little to test) | Search and filter fields have labels (0 unlabeled inputs except one hidden date input opened by a labelled button). Sign-in forms could not be exercised (no sign-in allowed). 3.3.7 / 3.3.8: not applicable signed-out. |
| 4.1 Compatible | **Fails (low/medium)** | 4.1.2: nested focusable marks in `role="img"`, role-less focusable rects (A9b-14), `article role="listitem"` (A9b-22). 4.1.3 status messages: loading states and toasts use `role="status"`; page changes are not announced (A9b-08). Real announcement behaviour: not checkable. |

What works well and should be kept: the skip link; one h1 and named landmarks everywhere; the shared `useModal`
dialog (palette, shortcuts, phone menu, time lens all trap and return focus); non-drag alternatives for every
slider and map; charts with a keyboard read-out and live region on /knowledge/time; Sanskrit `lang` on the reading
pages; no zoom lock; no sideways scrolling at 320 px; reduced motion honoured by every canvas.

## (d) Figures measured

- **axe-core, 316 runs** — rule → routes (of 79) → nodes: label-content-name-mismatch 79 → 2,334; color-contrast 25 → 487;
  target-size 19 → 873; link-in-text-block 6 → 60; nested-interactive 6 → 21; aria-required-children 4 → 16;
  aria-prohibited-attr 3 → 268; scrollable-region-focusable 3 → 17. Best practice: heading-order 5, aria-allowed-role 3,
  landmark-unique 1. Runs with no A/AA violation at all: 0 of 237 at 1440 px (every page has at least the header's
  label-in-name mismatch) and 31 of 79 at 375 px. axe also marked about 6,200 text nodes per desktop pass (7,780 at
  375 px) as contrast "needs review" (text over gradients, pictures or translucent layers); I did not review those
  one by one — the token table and the screenshots cover the patterns.
- **Token contrast** (`src/index.css`): `--ink`, `--muted`, `--faint`, `--accent` and the five collection colours on
  `--bg`, `--surface`, `--raised`: all ≥ 4.5:1 in dark, light and sepia (lowest: light `--accent` on `--raised` 4.73;
  sepia `--faint` on `--raised` 4.81; dark `--faint` on `--raised` 4.98) — the tracker's claim holds for these pairs.
  Outside the claim: dark `--faint` on `--accent-soft` 4.36; chart colours 2, 3, 4, 5, 8 as text in light 3.68–4.29;
  `--accent` at 60 % opacity 4.45 / 2.51 / 2.64 (dark / light / sepia); `--muted` at 70 % 5.07 / 3.63 / 3.47.
  Control borders: `--line` 1.16–1.47:1 and `--line-strong` 1.46–1.93:1 against every surface in every theme
  (3:1 needed where the border is the only boundary). Focus ring `--ring`: dark 9.5–11.2, light 4.7–5.4, sepia 5.2–6.2.
- **Worst real text contrast** (three themes): chapter verse-grid numbers 1.68 (dark), 2.58 (light), 2.29 (sepia);
  "Knowledge layer" eyebrow 4.45 / 2.46 / 2.58; chapter "Full text" buttons 3.75 (light), 3.65 (sepia); letter-card
  year 3.71 / 3.78; selected-filter count 3.23 / 3.54.
- **Structure**: 79 of 79 pages one h1, one main, 0 unnamed nav landmarks, 0 images without alt, 5 pages with a heading
  jump, 2 tables without caption, 1 duplicate id.
- **Navigation** (15 pairs): title changed 15 of 15 (0.1–2.7 s); focus on `<body>` afterwards 13 of 15; page announced 0
  of 15; scroll reset 15 of 15.
- **Keyboard, 1440 px** (63 page types, 3,780 Tab stops, 882 Shift+Tab stops): skip link first and working on 60 (3
  search pages focus their field); focus indicator = accent outline on 79 % of stops; no indicator on 7 measured
  selects, 1.14:1 on the bookmark button; stops entirely under the sticky header: 54 forward on 36 pages (the first
  stops after the skip link) and 22 backward on 9 pages; mouse-only clickable marks: 1,926 (letters week cells 623,
  network table cells 841, pipeline month bars 141, people bubbles 138, trends 89, flows 50 — each has a list, table or
  focusable sibling that leads to the same place, except the documented chart gaps).
- **Keyboard, 375 px** (14 page types, 840 Tab stops): 105 stops entirely covered and 181 partly covered, on 12 of 14
  page types — by the bottom tab bar 93, the header 17, a page's own sticky bar 4 (dictionary 24, song 19, verse 16,
  letters 13, letter 7, me 6, home 4, songs 4, talk 4, knowledge 3, talks 3, chapter 2). At 768 px the verse page has 3.
- **Dialogs**: focus kept inside — palette, shortcuts, time lens, phone menu: yes; verse drawer: no (12 of 16 stops
  outside); share card: no (19 of 24); Focus mode: no (12 of 12, focus never enters).
- **Reduced motion**: 0 running infinite animations under "reduce" on 11 pages; canvases still (globe 0 % against 12.9 %);
  "Top" button still animated on 8 of 8 pages; 12 of 39 motion files without handling.
- **Forced colours**: selected state lost in 9 of 9 groups and 11 of 13 pressed/current items; focus outline visible.
- **Reflow / spacing**: sideways scroll at 320 px: 0 of 79; content cut at 320 px: 9 pages; newly truncated with text
  spacing: 177 texts on 35 pages; 1 control cut (talk toolbar).
- **Small text at 375 px**: 971 texts under 12 px on 79 of 79 pages.
- **Target size at 375 px**: (pending — `targets.cjs`).
- **Reading aids**: size control 80–150 % (slider step 5 %, keys + / −, buttons on talk pages); at 100 %: Devanagari
  24 px, transliteration 20.8 px, translation 21.1 px, word-for-word 16.3 px, purport 18 px with line-height 1.75 and
  72 characters per line; 150 %: 36 / 31.2 / 31.7 / 24.5 / 27 px, 48 characters; 80 %: 92 characters per line. Devanagari
  and Bengali text use `--ink` (16:1 dark) at weight 400. Interface text does not follow the control (browser zoom
  does).

## (e) What could not be checked, and why

- **Screen-reader behaviour** (what is spoken, reading order of the virtualised lists, how the long chart labels and
  Sanskrit with `lang="sa"` sound, whether live regions are heard): needs a person with NVDA / JAWS / VoiceOver /
  TalkBack. I verified names, roles, states and live regions in the page only.
- **Signed-in screens** (sign-in form errors, administrator page, saved highlights with notes, quote card): no sign-in
  allowed; the quote-card dialog was read in code only.
- **Other browsers**: only Chromium (headless, software WebGL). Safari and Firefox differ for focus on scrolling
  regions, `:focus-visible` and forced colours.
- **Real touch devices, voice control and switch access**: emulated viewport only.
- **The live site**: not part of my task (identical build is assumed).

## (f) Five upgrade ideas (also filed as `idea` findings)

1. **A9b-30** — an accessibility gate in the project's own tests: axe-core in three themes plus a scripted Tab walk
   (no stop outside an open dialog, no stop entirely covered, no stop without an indicator), so row 10.3 can be closed
   on evidence.
2. **A9b-31** — one modal primitive and one route announcer: every overlay on `useModal`; after navigation announce the
   new title and move focus to the main heading.
3. **A9b-32** — a "Reading and accessibility" panel: shortcuts on/off, text size to 200 %, line spacing, paragraph
   width, underlined links, reduce motion, high contrast.
4. **A9b-33** — keyboard and screen-reader paths for highlighting and for chart marks (the gaps the tracker lists).
5. **A9b-34** — Sanskrit and Bengali easier to listen to: `lang` on every passage, word-for-word as a definition
   list, a "skip the script" choice for screen-reader users.

## Re-check on the newest commit `c2ee82182` (port 4935)

(pending)
