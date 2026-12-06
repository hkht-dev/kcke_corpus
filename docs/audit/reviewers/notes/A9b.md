# A9b — accessibility of the whole app (WCAG 2.2 levels A and AA)

Reviewed commit `4274632bd` (build on `http://127.0.0.1:4918`). Pages touched by releases 11–13 were tried again on the
build of `c2ee82182` (port 4935), and the sign-in page of release 14 (`1814c1f3c`) once on the locked copy (port 4874,
signed out, no sign-in attempted). Tracker row: **10.3**. I reviewed only; nothing was changed in the repositories.
Scripts, logs, JSON and screenshots: `S/agents/A9b/`. Findings: `S/findings/A9b.jsonl` (34 lines, ids `A9b-NN`);
matrix: `S/matrix/A9b.jsonl`; connections: `S/connections/A9b.jsonl`.

Result in one paragraph: the base is sound — one h1, one main, named landmarks, a working skip link, text tokens that
pass in three themes, charts with names and tables, no sideways scrolling at 320 px, reduced motion honoured by every
canvas. The whole-site audit that the tracker lists as "not done" gives 29 findings (19 medium, 10 low; none critical or
high), and I add 5 ideas (3 medium, 2 low). The heaviest are: single-key shortcuts that cannot be turned off, three overlays marked modal
that do not hold focus, focus hidden under the sticky header and the phone tab bar, names that do not contain the
visible label on every page, text dimmed below 4.5:1, selected state shown by colour alone, and no announcement after
in-app navigation. A screen-reader pass by a person is still missing and cannot be replaced by my checks.

## (a) What was checked

| Check | Coverage | Script → evidence |
|---|---|---|
| Automated rules (axe-core 4.14.1; tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa; best-practice kept apart) | 79 smoke routes (no `/embed/*` frames) × 1440 px dark, light, sepia and 375 px dark = **316 runs**, 0 errors | `axe_batch.cjs` → `axe/<name>.<view>.<theme>.json`; `axe_rules.json`; `contrast_groups.json` |
| Colour tokens | every text token on every surface token, three themes, also the "more contrast" values; control borders and focus ring at 3:1 | `tokens.py` (figures in d) |
| Structure | h1, heading order, main, nav names, lang, tables, lists, live regions, ids — 79 routes | same records (`page.*`), `structure.py` |
| In-app navigation | 15 route pairs: title, focus, live regions, scroll, Back | `nav.cjs` → `nav.json` |
| Keyboard | skip link, 60 Tab stops + 14 Shift+Tab, indicator classified by style and by pixels, cover by sticky or fixed parts, mouse-only clickables: 63 page types at 1440 px dark, 14 at 375 px, 3 at 768 px, 4 in light and 4 in sepia | `keyboard.cjs`, `kbd_summary.py` → `kbd/*.json`, `shots/focus/` |
| Dialogs and overlays | 16 tests: ⌘K palette (3 ways in), shortcuts overlay, Display menu, header menu, time lens, phone menu, verse drawer (verse page, talk page, phone), share card, Focus mode (also by key f), sing-along, highlight toolbar; header menu and Focus mode run twice | `dialogs.cjs`, `shortcuts.cjs` → `dialogs.json`, `dialogs.run1.json`, `shortcuts.json`, `shots/dialogs/` |
| Single-key shortcuts | at runtime: on the page, on a link, in a text field; the ? list | `shortcuts.json` |
| Pictures (canvas / SVG / WebGL) | 22 pages: name, description, table or list alternative, focusable marks, keyboard use; timeline keys twice | `pictures.cjs`, `retry.cjs` → `pictures.json`, `retry.json`, `shots/pictures/` |
| Reduced motion; self-running movement | 11 pages with and without the preference (animations, canvas pixels, footer "Top"); movement after 8 s and 18 s on 3 pages | `prefs.cjs motion`, `retry.cjs` → `motion.json`, `retry.json` |
| Forced colours | 12 pages (11 at 1440 px, verse at 375 px) | `prefs.cjs forced` → `forced.json`, `shots/forced/` |
| Non-text contrast | control outlines and selected states, 9 pages × 3 themes | `nontext.cjs` → `nontext.json` |
| Reflow, text spacing | 79 routes at 320 × 640 and at 375 px with the WCAG 1.4.12 overrides; 200 % zoom (720 × 450) on 5 pages | `reflow.cjs`, `retry.cjs` → `reflow/*.json`, `shots/reflow/`, `shots/spacing/` |
| Target size and small text on phones | 79 routes at 375 px, real hit area (element + `::after` touch areas + wrapping label), text a reader can see | `targets.cjs` → `targets/*.json`, `targets_summary.json` |
| Reading aids | size control at 80 / 100 / 150 %, line length, word-for-word preview by mouse and keyboard | `pictures.json` (`reading_size`, `word_for_word`), `shots/reading/` |
| Newest builds | see "Re-check" and "Sign-in page of release 14" below | `new/`, `r14/` |

Screenshots I looked at myself: about 40 (focus crops in dark, light and sepia ×9; dialogs ×8; forced colours ×6;
pictures ×4; reading ×2; reflow, spacing and zoom ×5; "Close in meaning" ×3; sign-in page ×2; two smoke shots of A11).

## (b) Design rules R1–R12, as far as they touch accessibility

| Rule | Verdict for my area | Evidence / finding |
|---|---|---|
| R1 width | No accessibility effect: no page scrolls sideways at 320 px or at 200 % zoom. | `reflow/*.json`, `retry.json` |
| R2 one colour per collection | As text the collection colours pass on bg / surface / raised in all themes; they fail when dimmed with opacity (3.7:1) and on their own tint in light. Charts do not rely on colour alone where checked (shapes, labels, tables); forced colours remove legend swatches. | A9b-10, A9b-11, A9b-18 |
| R3 / R4 headings and labels | One h1 on 79 of 79 pages; h1 → h3 jump on five knowledge pages. `.label` and `.eyebrow` are 12 px on phones — correct. | A9b-22 |
| R5 cards | Card links show focus by a 1 px border in the accent colour (visible); a second link 16 px high sits on letter and person cards. | A9b-13, A9b-29 |
| R6 buttons | `.btn` keeps the global focus outline. Hand-made controls drop it: 10 select pills (no change at all) and the bookmark "Save" (1.14:1). | A9b-06 |
| R7 selected state | **The rule itself is the problem**: "accent text on `--accent-soft`" differs from the unselected look by 1.14–1.48:1 only — colour alone. In forced colours the state disappears. | A9b-28, A9b-18, A9b-11 |
| R8 AI notice | `<KgNotice/>` is present on knowledge pages; the "Knowledge layer" eyebrow of the panel is dimmed to 2.46:1 (light). On /knowledge/questions focus is put into the question field on load, past the h1 and the notice (by design; a screen-reader user starts below the notice). | A9b-10 |
| R9 measure | Purport: 72 characters per line at 100 %, 48 at 150 %, 92 at 80 %. | `pictures.json` |
| R10 stat tiles | No accessibility problem found (numbers are text). | — |
| R11 charts | Every chart checked has a name; most have a table or list. Gaps: focusable marks inside `role="img"`, focusable bars without a role, mouse-only cells (the tracker lists these), 160 Tab stops in the word bubbles. | A9b-14, A9b-33 |
| R12 phones | **Not met.** 5,037 of 9,460 standalone controls under 44 px (42 footer links on every page); text under 12 px on every page (tab-bar labels 11 px, footer badge 10 px). Header logo fixed at `c2ee82182`. | A9b-29, A9b-24 |

## (c) Accessibility notes — verdict per WCAG guideline group

"Fails" lists findings. "Not checkable" means it needs a person with a real screen reader (NVDA, JAWS, VoiceOver,
TalkBack) or a real device — I could only read names, roles, states and live regions from the page.

| Group | Verdict | Notes |
|---|---|---|
| 1.1 Text alternatives | **Pass with slips** | 0 images without alt on 79 pages; every canvas / SVG chart checked has a name, most a data table (often visually hidden) or a list. Slip: focusable marks inside `role="img"` (A9b-14). How the long chart names sound: not checkable. |
| 1.2 Time-based media | Not applicable | The app plays no audio or video (talks are transcripts). |
| 1.3 Adaptable | **Fails (A)** | h1, main, navs, lists, table headers are right. Fails: pipeline tables' ARIA structure (A9b-15); heading jumps, tables without caption, a duplicate id, `article role="listitem"` (A9b-22). 1.3.4: no orientation lock. 1.3.5: the sign-in field has `autocomplete="email"`. |
| 1.4 Distinguishable | **Fails (A and AA)** | 1.4.1: selected state by colour alone (A9b-28), links in sentences by colour alone (A9b-16). 1.4.3: A9b-09, A9b-10, A9b-11. 1.4.4: pass (no zoom lock; 200 % works). 1.4.10: pass with slips (A9b-23). 1.4.11: control outlines 1.26–1.39:1 (A9b-27), focus indicator (A9b-06). 1.4.12: A9b-23. 1.4.13: A9b-21, A9b-25. |
| 2.1 Keyboard accessible | **Fails (A)** | Everything is reachable except what the tracker already lists (highlight toolbar, timeline dots, heat cells, constellation nodes — confirmed) and three scroll areas (A9b-17). No keyboard trap anywhere. 2.1.4: single-key shortcuts cannot be turned off (A9b-07). |
| 2.2 Enough time | **Fails narrowly (A)** | No time limits. 2.2.2: home hero and globe move without a pause control (A9b-26). |
| 2.3 Seizures | Pass | Nothing flashes. (2.3.3 is AAA: A9b-20.) |
| 2.4 Navigable | **Fails (AA; A for focus order)** | Skip link first and working on 60 of 63 page types (three search pages focus their field on purpose). Titles change on every navigation. Fails: 2.4.3 in overlays (A9b-01, -02, -03) and after navigation (A9b-08); 2.4.7 (A9b-06); 2.4.11 (A9b-04, A9b-05). Tab order follows the page (67 backward jumps in 63 walks, all explained by columns, inner scroll areas or the footer). |
| 2.5 Input modalities | **Fails (A and AA)** | 2.5.3 on every page (A9b-12); 2.5.8 (A9b-13 at 1440 px, A9b-29 at 375 px). 2.5.7: every drag has a button or key alternative (time-lens sliders + presets + year buttons; timeline buttons and keys; galaxy keys; globe place list) — pass. 2.5.1, 2.5.2, 2.5.4: nothing found. |
| 3.1 Readable | **Fails (AA)** | `<html lang="en">` everywhere; verse, chapter, śloka and dictionary pages mark Sanskrit and Bengali; talks, compare, songs, Q&A do not (A9b-19). |
| 3.2 Predictable | Pass | No change of context on focus or input; navigation is consistent. |
| 3.3 Input assistance | Pass (little to test) | Search and filter fields have labels. The sign-in form has a label, `role="alert"` for errors and `role="status"` for the confirmation in code; I could not submit it. 3.3.7 / 3.3.8: sign-in is by provider button or e-mailed link — no password, no puzzle. |
| 4.1 Compatible | **Fails (A)** | 4.1.2: focusable marks without a role inside `role="img"` (A9b-14), `article role="listitem"` (A9b-22). 4.1.3: loading states and toasts use `role="status"`; a new page is not announced (A9b-08). What is actually spoken: not checkable. |

Keep, because it works: the skip link; one h1 and named landmarks everywhere; the shared `useModal` dialog (palette,
shortcuts list, phone menu, time lens hold focus and return it); non-drag alternatives for every slider and map;
keyboard panning and zooming of the timeline and the galaxy; the chart with a read-out and live region on
/knowledge/time; the per-bar buttons of the Question atlas; `lang` on the reading pages; no zoom lock; no sideways
scrolling; reduced motion honoured by every canvas; "more contrast" and forced-colours rules in the stylesheet.

## (d) Figures measured

- **axe-core, 316 runs** — rule → routes (of 79) → nodes: label-content-name-mismatch 79 → 2,334; color-contrast 25 →
  487; target-size 19 → 873; link-in-text-block 6 → 60; nested-interactive 6 → 21; aria-required-children 4 → 16;
  aria-prohibited-attr 3 → 268; scrollable-region-focusable 3 → 17. Best practice: heading-order 5 routes,
  aria-allowed-role 3, landmark-unique 1. Runs without any A/AA violation: 0 of 237 at 1440 px (every page has at least
  the header's label mismatch), 31 of 79 at 375 px. axe also marked about 6,200 text nodes per desktop pass (7,780 at
  375 px) as contrast "needs review" (text over gradients or translucent layers); I did not review those one by one.
- **Token contrast** (`src/index.css`): `--ink`, `--muted`, `--faint`, `--accent` and the collection colours on `--bg`,
  `--surface`, `--raised` are all ≥ 4.5:1 in dark, light and sepia (lowest 4.73; the tracker's tightest pair, 4.53, is
  light `--accent` on `--accent-soft`) — the tracker's claim of 120 pairs holds. Outside those pairs: dark `--faint` on `--accent-soft` 4.36; `--accent` at 60 % opacity 4.45 / 2.51 / 2.64
  (dark / light / sepia); `--muted` at 70 % 5.07 / 3.63 / 3.47. Borders: `--line` 1.16–1.47:1, `--line-strong`
  1.46–1.93:1 on every surface; with "more contrast" `--line-strong` is 4.6–5.7:1. Focus ring: dark 9.5–11.2, light
  4.7–5.4, sepia 5.2–6.2. Reading text: `--ink` on `--bg` 17.1 / 17.3 / 12.4.
- **Worst real text**: chapter verse-grid numbers 1.68 (dark), 2.58 (light), 2.29 (sepia); "Knowledge layer" eyebrow
  4.45 / 2.46 / 2.58; chapter "Full text" 3.75 (light), 3.65 (sepia); letter-card year 3.71 / 3.78; selected-filter
  count 3.23 / 3.54; time-lens empty years 3.33 (dark).
- **Structure**: 79 of 79 pages one h1, one main, 0 unnamed navs, 0 images without alt; 5 pages with a heading jump, 2
  tables without caption, 1 duplicate id; passages without `lang`: talk 76 of 76 lines, compare 16 of 17, song 26 of 26.
- **Navigation** (15 pairs): title changed 15 of 15 (0.1–2.7 s); focus on `<body>` afterwards 13 of 15; new page
  announced 0 of 15; scroll reset 15 of 15.
- **Keyboard, 1440 px** (63 page types, 3,780 Tab stops, 882 Shift+Tab stops): indicator is the accent outline on 79 %
  of stops, a border or child mark on the rest; none on 7 select menus measured (0 changed pixels; 10 in code), 1.14:1
  on the bookmark button; stops entirely under the sticky header: 54 forward on 36 pages, 22 backward on 9 pages;
  mouse-only marks 1,926 (letters week cells 623, network cells 841, pipeline bars 141, people bubbles 138, trends 89,
  flows 50) — each has a list, table or focusable sibling except the chart gaps the tracker lists.
- **Keyboard, 375 px** (14 page types, 840 stops): 105 stops entirely covered and 181 partly, on 12 of 14 page types —
  tab bar 93, header 17, a page's own sticky bar 4 (dictionary 24, song 19, verse 16, letters 13, letter 7, me 6).
- **Overlays**: focus kept inside — palette, shortcuts list, time lens, phone menu: yes. Verse drawer: 12 of 16 stops
  outside (8 of 12 on a phone). Share card: 19 of 24. Sing-along: 16 of 16. Focus mode: 12 of 12, focus never enters
  (two runs, and by key f).
- **Shortcuts**: on the page and on a link, t changed the theme, . hid header and footer, + changed the text size, r
  left the page; inside a text field the keys were typed (good); 26 shortcuts listed, no switch, f not listed.
- **Pictures**: timeline canvas — + / − zoom, arrows pan, Shift+arrows, Home: all work (two runs); galaxy keys work;
  word bubbles 160 Tab stops, places map 112.
- **Movement**: with "reduce motion" 0 running infinite animations and still canvases on 11 pages (globe 0 % against
  12.9 %); without it the globe still changes 11.1 % and the home hero 1.9 % of their pixels after 18 s; footer "Top"
  animated on 8 of 8 pages under "reduce"; 12 of 39 files that animate have no reduced-motion handling.
- **Forced colours**: selected state lost in 9 of 9 groups and 11 of 13 pressed or current items; legend swatches
  vanish; canvas keeps theme colours; focus outline visible.
- **Non-text contrast**: control outline 1.39 / 1.26 / 1.37:1 (dark / light / sepia) on 77 of 80 controls measured in
  each theme — 65 unticked filter checkboxes, 7 select pills, 4 text fields, 1 switch; selected against unselected: text 1.14 / 1.48 / 1.22, fill 1.26 / 1.20 / 1.22 in 5 of 11 groups.
- **Reflow, spacing, zoom**: sideways scroll at 320 px 0 of 79; content cut at 320 px on 9 pages; with text spacing
  177 newly truncated texts on 35 pages and 1 control row cut (talk toolbar, 36 px); at 200 % (720 × 450) no sideways
  scroll on 5 pages, header + tab bar take 118 of 450 px (26 %).
- **Phones, 375 px**: 9,460 standalone controls; 359 with an enlarged touch area; under 44 px 5,037 (footer 3,318,
  header 158, content 1,561 on 48 page types); failing WCAG 2.5.8 in content 452 on 22 page types; visible text under
  12 px 874 (tab bar 395, footer 316, content 163 on 18 page types) + 97 chart texts under 11 px.
- **Reading aids**: size control 80–150 % (step 5 %, keys + / −); at 100 %: Devanagari 24 px, transliteration 20.8 px,
  translation 21.1 px, word-for-word 16.3 px, purport 18 px with line height 1.75; 150 %: 36 / 31.2 / 31.7 / 24.5 /
  27 px. Devanagari and Bengali use `--ink` (17:1 dark) at weight 400. Interface text does not follow the control
  (browser zoom does). Word-for-word: Enter pins the preview; the meanings are also printed inline.

## Re-check on the newest commit `c2ee82182` (port 4935)

Run on the new build: axe on the 8 changed page types × 4 runs — **identical rule and node counts in all 32 runs**;
keyboard walk on 7 page types at 1440 px and 3 at 375 px — same figures; verse drawer on the talk page (12 of 16
outside); 6 navigations (focus on body 5 of 6); target sizes and small text on 8 page types; reflow and text spacing on
7; forced colours and reduced motion on talks and letters; control outlines on talks and letters; shortcut keys.
Every finding that touches these pages, the header or the time lens carries `recheck` (22 findings): 21 "still
present", 1 "changed" (A9b-29: the logo part is fixed). The header menu was run again as well (A9b-25).

- **Header logo**: 121 × 32 px before, 121 × 44 px now on phones (header and footer) — fixed (`new/logo.json`).
- **Time lens**: unchanged for a reader — named dialog, focus goes to the first slider, 0 of 60 Tab stops leave it, Esc
  returns focus to the button; sliders move with arrow keys; presets and 31 year buttons are the non-drag way. The
  hidden table "Talks and letters per year" (32 rows) is still exposed to assistive technology; it now sits in a
  visually hidden wrapper instead of being positioned itself. axe inside the open dialog, both builds: one rule — the
  year buttons of years without talks or letters are 3.33:1 (added to A9b-10). The dialog is not marked `aria-modal`
  although it behaves as one (harmless; worth setting).
- **"Close in meaning"** (end of a talk page and of a letter page; 5 cases: 1440 px dark and light, 375 px dark and
  sepia): a region named by its h2 "Close in meaning"; the sentence that it is a statistical ranking, not an
  interpretation; a list of 8 links; each link's name carries the kind in hidden text ("… Talk: Class · 12 Sept 1968 ·
  San Francisco"); "Search by meaning →". Keyboard: 9 Tab stops in order, each with a visible 2 px ring, none covered
  by the header or the tab bar; link rows 44–87 px high on phones. axe on the block: 0 violations in all 5 cases. Two
  small remarks, no finding: sighted readers get the kind only from the dot colour and the second line (the word
  "Talk:" is hidden); the heading is 11 px at 1440 px (12 px on phones), like every `.label`.
- New loading states (`Holding`, `TallLoading`) wrap the same `role="status"` loader as before.

## Sign-in page of release 14 (`1814c1f3c`, port 4874, signed out) — one pass

No finding. Title "Vāṇī Atlas — Sign in", `lang="en"`, description "A private library, by invitation."; a deep link
(/lectures) shows the same page and nothing of the inside. Landmarks: banner, main, contentinfo; h1 "Vāṇī Atlas", h2
"Sign in or ask for access", h2 "How you get in". Keyboard: theme button → "Continue with Google" → field "Email
address" (label, `autocomplete="email"`, required) → "Email me a sign-in link"; every stop shows focus; nothing is
covered. axe: 0 violations in dark, light, sepia and at 375 px (19 texts over the background gradient are "needs
review"; by eye they are clear). Controls 44–48 px high on phones. No sideways scroll at 320 px or at 200 %; nothing
clipped with text spacing. Small remarks: two texts at 11 px on phones ("A private library · by invitation", "or by
email"); the background drifts in an endless 24 s animation without a pause control, and is still with "reduce
motion"; the sign-in card is an `<aside>` although it holds the page's main action. Not checked: what is announced
after submitting the form (no sign-in attempt allowed; the code has `role="alert"` and `role="status"`).

## (e) Not checked, and why

- **Screen-reader behaviour** — what is spoken, reading order of virtual lists, how long chart names and Sanskrit with
  `lang="sa"` sound, whether live regions are heard: needs a person with NVDA / JAWS / VoiceOver / TalkBack.
- **Signed-in screens** — waiting page, administrator page, saved highlights with notes, the quote-card dialog (read in
  code only): no sign-in allowed.
- **Other browsers and real devices** — only Chromium (headless, software WebGL), emulated phone viewport. Safari and
  Firefox differ for focus on scroll areas, `:focus-visible` and forced colours; voice control and switch access not
  tried.
- **The live site** — not part of my task.
- **"More contrast" preference at runtime** — the tokens were computed (they pass), no page was loaded with it.
- **Contrast "needs review" nodes** of axe (text over gradients and pictures): patterns checked by token table and
  screenshots, not node by node.
- **Reduced motion** on pages other than the 11 measured (+ talks and letters on the new build).
- **Release 14** beyond the one sign-in pass; **keyboard walk in light and sepia** beyond 4 page types each.
- `in_flows` in my connections file is a text match against the flows reports and sources — a heuristic.

## (f) Five upgrade ideas (also filed as `idea` findings)

1. **A9b-30** — an accessibility gate in the project's own tests: axe-core in three themes plus a scripted Tab walk
   (no stop outside an open dialog, none entirely covered, none without an indicator), so row 10.3 closes on evidence.
2. **A9b-31** — one modal primitive and one route announcer: every overlay on `useModal`; after navigation announce
   the new title and move focus to the main heading.
3. **A9b-32** — a "Reading and accessibility" panel: shortcuts on / off, text size to 200 %, line spacing, paragraph
   width, underlined links, reduce motion, high contrast.
4. **A9b-33** — keyboard and screen-reader paths for highlighting and for chart marks (the gaps the tracker lists).
5. **A9b-34** — Sanskrit and Bengali easier to listen to: `lang` on every passage, word-for-word as a definition
   list, a "skip the script" choice for screen-reader users.

## Accessibility result per area

Keyboard = reach, order, visible focus, overlays. Names = roles, names, structure, language. Zoom = 320 px, 200 %,
text spacing, phone targets. "n.m." = not measured on these pages.

| Area | Keyboard | Names | Contrast | Reduced motion | Zoom |
|---|---|---|---|---|---|
| Reading: library, chapters, verse page, compare, books, verse drawer | Reachable; first 1–3 stops under the header, chapter 6 of 14 backward; verse drawer and Focus / Recitation mode do not hold focus (01, 03); "Save" focus 1.14:1 | Good structure and `lang`; "Save" and "Full text" names differ from the label (12) | Reading text 12–17:1; verse grid 1.7–2.6:1 (09); "Full text", "Knowledge layer" dimmed (10) | Still; "Top" animates (20) | No sideways scroll; size 80–150 %; 134–145 small controls on a phone verse page (29) |
| Language and highlights: dictionary, śloka index, word-for-word, highlights, share cards | Share card does not hold focus (02); highlight toolbar not reachable (tracker gap); preview not dismissible (21); 24 of 60 stops under the tab bar on phones (05) | Letter tabs: name differs from label (12) | Pass, but "Search in" selected by colour only (28) | n.m. | No sideways scroll; 6–10 texts truncated with spacing; 31 words fail 24 px on phones |
| Talks and Q&A | 4 select menus without focus (06); talk page 3 + 2 stops under the header; year bars focusable | Verse lines without `lang` 76 of 76 (19); bookmark names (12) | Pass except "Knowledge layer" (10); outlines 1.3:1 (27) | Still; "Top" animates | Toolbar row cut 36 px with spacing (23); year bars 18 px on phones |
| Letters, people, network | 2 select menus without focus (06); week and network cells mouse-only with a table beside | `article role="listitem"` (22); link nested in chart (14) | Card year 3.7:1 light and sepia (10); count 4.36 (11) | Network still | No sideways scroll; 20 texts truncated on the network; place links 16 px high (13, 29) |
| Timeline and time lens | Timeline keys work; dots not reachable (tracker gap); time lens holds and returns focus | Named; hidden data table | Empty-year buttons 3.33:1 (10); canvas ignores forced colours (18) | Still | No sideways scroll; 4 texts truncated |
| Globe, places, day, today, journeys | Place list reachable; rotation has no pause (26); map 112 Tab stops | Focusable marks inside `role="img"` (14) | 1 small count | Globe still | Globe label cut at 320 px; /places 95 and /places/:id 47 controls fail 24 px on phones |
| Search, ⌘K palette, shortcuts | Palette holds and returns focus; single keys cannot be turned off (07) | Good | Unticked filter boxes 1.3:1 (27) | n.m. | Nothing cut |
| Explore pictures, constellation, meaning | Marks show focus; word bubbles 160 Tab stops; constellation nodes not reachable (tracker gap) | Charts named, atlas has a list view | 3 nodes on /meaning (light) | Still | "People network" button cut at 320 px on 3 pages (23); flow bands 17 px high |
| Knowledge hub, galaxy, concept and subject pages, review | Galaxy keys work; year bars focusable but without a role (14) | 7–31 bars with a name but no role (14); 2 tables without caption (22) | Pass | Still | Year bars 9 px wide (13, 29) |
| Catalogues, unit view, panel, Question atlas, themes over time | Year bars 6 px wide; 5 of 14 backward stops under the filter bar; question field takes focus on load | h1 → h3 on 5 pages (22); bookmark names (12) | Count on selected chip 4.36 (11) | n.m. | Unit page of a talk: 18 texts cut at 320 px (23) |
| Coverage and provenance: pipeline, stage 4, source, open data | Reachable; code blocks cannot be scrolled by keyboard (17) | Item tables' ARIA structure broken (15) | Selected-filter count 3.2–3.5:1 (10) | n.m. | One id cut at 320 px |
| Songs | Sing-along does not hold focus (02); one select without focus (06) | Lyrics without `lang` 26 of 26 (19) | 1 node (light, sepia) | Still | 19 of 60 stops under the tab bar on phones |
| My Atlas and sign-in | Fine; sign-in page (release 14): 4 stops, all visible | Sign-in field labelled, `autocomplete` set | /me: links by colour only (16), period chips by colour only (28); sign-in 0 violations | Sign-in background still | No sideways scroll at 320 px and 200 % |
| Shell, home, error pages | Skip link works; header menus by arrows; hover panel not closable with Esc (25); focus under header and tab bar (04, 05); focus lost after navigation (08) | Header search button name ≠ label on every page (12) | Tokens pass; "more contrast" and forced-colours rules exist; selected state lost in forced colours (18) | Home canvas still; hero keeps drifting otherwise (26) | Hero pill cut at 320 px; at 200 % the bars take 26 % of the height; footer links 16–17 px high (29); tab-bar labels 11 px (24) |
