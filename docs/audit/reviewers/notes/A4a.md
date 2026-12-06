# A4a — search, the jump palette, keyboard shortcuts, serendipity

Reviewed: production build of commit `4274632bd` on `http://127.0.0.1:4907` (Chromium through Playwright). The search
page, the palette, the shortcuts, the home page and the search index are byte-identical at `c2ee82182`; the two findings
that touch the time lens and talk / letter pages were tried again on the newest build (`:4937`). Tracker rows: 6.1, 1.3,
1.7, 6.2, 5.3 (search half), 13.5. Findings: `S/findings/A4a.jsonl`. Scripts and raw results:
`S/agents/A4a/` (`*.cjs`, `pf_offline.py`, `out/*.json`, `shots/*.png`).

The machine was shared: load average 8–54 during most runs. Every defect below was seen at least twice; where a fault
shows only on a slow machine the finding says so.

## (a) What was checked

| What | Widths × themes | Script → result |
|---|---|---|
| The index itself, read outside the browser: all 52,624 records, ids, kinds, filters, stanza anchors, files and bytes | — | `pf_offline.py` → `out/pf_offline.json` |
| Counts for 30 queries read from Pagefind in the page | 1440 dark | `s1_counts.cjs` → `out/s1_counts.json` |
| `/search`: empty page, typing (status line and tabs sampled every frame), tabs, all six filter groups, chips, Clear all, Songs tab | 1440 dark | `s2_ui.cjs`, `s2b_typing.cjs` |
| `/search`: 12 deep links with reload, Back / Forward, odd input (none, one letter, 647 characters, quotes, `<script>`, `<img onerror>`, `%`, `+`, `&`, `#`), Devanagari, Bengali script, Enter on a reference | 1440 dark | `s3_ui.cjs` |
| `/search`: result links of the five kinds, load more ×3 ways, keyboard, phone filter panel, time lens, index unreachable, sorting, the "Nothing found" flash | 1440 dark, 375 light | `s3b_ui.cjs` |
| `/search` and `/search?q=surrender`: overflow, CLS, small controls, small text, landmarks, headings, console | 1440, 768, 375 × dark, light, sepia (18) | `s7_matrix.cjs` → `out/s7_matrix.json`, `shots/search_*.png` |
| Palette: 22 references and dates, 12 names, 25 commands and section names, text, unknown input, Devanagari, keys and focus, recents, phone | 1440 dark, 375 light | `s4_palette.cjs`, `s9_retest.cjs` |
| Shortcuts: the overlay, all 26 keys, chord rules, guards while typing, the key r 22 times | 1440 dark | `s5_keys.cjs`, `s9_retest.cjs` |
| Home: verse of the day with the clock set (three time zones, six days), the card, Surprise me, catalogue "Surprise me", `/qa` random | 1440 dark, 768 sepia, 375 light | `s6_serendipity.cjs`, `s9_retest.cjs` |
| Second looks: typing under CPU throttling, Back from a result, date sort, Enter on a reference, u on the home page, j / k on songs, the newest build | 1440 | `s8_retest.cjs`, `s9_retest.cjs` |

About 45 of the 62 screenshots in `shots/` were looked at one by one (search in three themes and three widths, the
phone filter panel, the palette in eight states, the overlay, zen mode, the daily-verse card, two catalogue draws).
Shared results used: `S/agents/A11/smoke-all/report.json` (`/` and `/search?q=surrender` are in the smoke test),
`S/agents/A11/flows-*/report.json` (flows `1.3-jump`, `1.3-command`, `1.7-keys`, `5.3-forgiving`, `6.1-search`,
`6.2-surprise`, `13.5-palette-song`).

### The key table (row 1.7: "test key by key")

| Key | The list says | Result |
|---|---|---|
| `?` | Show this list | Works. Dialog with a name, focus in the filter box, Tab stays inside (27 stops), Esc and a click outside close it, focus returns to the opener. Filter: "theme" → 1 row, Enter runs it; "sloka" finds "Śloka index"; "zzz" → "No shortcut matches". Also opened by the footer button (from 640 px) and the palette command. |
| `/` | Search or jump anywhere | Works (empty field, the character is not typed). On `/search` it focuses the page's own box instead. |
| `r` | Open something at random | Works, 22 of 22 presses opened an existing page. Draws: verse (only from the 200 most-cited), talk, letter; never a song or book chapter (A4a-18). Honours the time lens for talks and letters. |
| `u` | Up one level | Works where there is a breadcrumb: verse → chapter (at the verse) → book → Scriptures → home; talk → Talks of its year; letter → Letters of its year; song → its songbook; prose chapter → its book. On the home page it goes back to the previous page (A4a-25). |
| `Esc` | Close this list · leave zen mode | Works. |
| `j` | Next paragraph or section | Works: purport paragraphs on a verse page (focus moves too), segments on a talk (`#S02` …), verses on a chapter page, stanzas on a song; a screenful (80 %) on letters, prose chapters, home, lists. |
| `k` | Previous paragraph or section | Works as `j` — except on song pages, where it never moves (A4a-29). |
| `+` `=` | Larger reading text | Works: 100 → 105 → 110 … up to 150 %; verse text 18 → 18.9 → 19.8 px; stored. Ctrl + `+` is left to the browser. |
| `-` | Smaller reading text | Works, down to 80 %. |
| `t` | Next theme: light, sepia, dark | Works (dark → light → sepia → dark), stored, a note names the theme. |
| `.` | Zen mode: hide header and footer | Works: header and footer go, an "Exit zen" button and a note appear; it stays on across pages; `.`, Esc or the button leave it. |
| `g h` | Home | `/` ✓ |
| `g r` | Scriptures | `/read` ✓ |
| `g b` | Books | `/books` ✓ |
| `g t` | Talks | `/lectures` ✓ |
| `g q` | Questions & answers | `/qa` ✓ (menu name: Q&A) |
| `g l` | Letters | `/letters` ✓ |
| `g i` | Timeline | `/timeline` ✓ |
| `g g` | Globe | `/globe` ✓ |
| `g p` | People | `/people` ✓ |
| `g d` | Sanskrit dictionary | `/dictionary` ✓ |
| `g s` | Śloka index | `/slokas` ✓ |
| `g j` | Journeys | `/journeys` ✓ |
| `g e` | Explore | `/explore` ✓ (menu name: Explore hub) |
| `g o` | On this day | `/today` ✓ |
| `g m` | My dashboard | `/me` ✓ (menu name: My Atlas) |

Chord rules: `g` shows a hint ("go to — press a letter · ? lists them"); after 1.6 s the second key does nothing; an
unknown second key or Esc cancels; Shift + letter works too; Back returns to the page before the jump.
Guards: the keys typed into the search box, the dictionary, letters, people, songs and Q&A filters and the sort select
did nothing but type; nothing fires inside the palette or the overlay's filter, with Ctrl / Alt / Meta held, or with the
phone drawer open. With the Display menu open `t` still changes the theme.
Keys that work but are not in the list: `←` `→` (verse, letter, day pages), `f` (verse and talk focus view), `[` `]`
(talk segments), `e` (chapter page), `↓ ↑ j k Home Esc Enter` in search results (A4a-20).
Browser and screen-reader keys: no Ctrl / ⌘ / Alt combination is taken except ⌘K / Ctrl+K (palette). Single letters
collide with nothing in Chromium; in Firefox `/` is "quick find" (the site takes it over); screen readers in browse
mode keep single letters for themselves, so the shortcuts are simply not reachable there — not tested with a real
screen reader.

## (b) Design rules R1–R12 in this area

| Rule | Result | Evidence |
|---|---|---|
| R1 width | pass | `/search` is `<Page wide>` and has no detail pages of its own. |
| R2 colour | pass | Kind badges, tab dots and tiles use the five collection colours and nothing else (`KIND_META`: `text-verses / -lectures / -letters / -books / -songs`); the same chips in the palette. Selected states use the accent only. |
| R3 / R4 headings and labels | partly | h1 through `PageHeader` ("Search the teachings", eyebrow "Full-text search"); filter legends are `.label`. Result titles are hand-made (`font-display text-lg font-semibold`, same look as `.h-card`); "Verse of the day" is a hand-made uppercase line in verses colour (`Home.tsx`), neither `.eyebrow` nor `.label`. |
| R5 cards | partly | Result cards `.card p-4 sm:p-5`. Paddings outside the scale: "Nothing found" `p-8`, the empty-page and missing-index cards `p-6 sm:p-8`, verse of the day `p-4 sm:p-9`. |
| R6 buttons | partly | "Load more" and the Surprise buttons are `.btn`. Two primary buttons on the home page ("Read with purport" and "Surprise me"). |
| R7 selected state | partly | The kind tabs are hand-made pills (accent border, ink text, 30 px high), not the `.tab` look (accent text on accent-soft); filter rows use accent-soft. |
| R8 AI notice | n.a. | No knowledge-layer content in search or palette (the layer is not in the index). The catalogue page reached by "Surprise me" carries the full notice. |
| R9 measure | pass | Result excerpts are serif 16.3 px (`text-[1.02rem]`); display face only in titles of one or two lines. |
| R10 stat tiles | partly | The five tiles of the empty search page are a hand-made `<dl>` (`dt.label` + `dd.font-display`), not `<Stat>`; number in ink, colour by a dot: same look. |
| R11 charts | partly | The year histogram has a title and unit ("Year — talks & letters per year"), 31 bars, linear; its axis labels are 10 px (rule: 11). No legend needed. |
| R12 phones | fail | `/search` at 375 px: tabs 30 px, Filters 26, Sort 27, Clear 32, filter rows 32, example chips 34, Load more 38, year bars 10 px wide; badge and legend text 10–11 px (A4a-11). Palette: rows 44 px and 16 px field (good), group headings 11 px, key hints 10 px, no close control (A4a-27). The footer button to the shortcut list is hidden on phones (keys make no sense there). |

## (c) Accessibility notes

- **Palette**: `role="dialog"` with a name, the field is a combobox tied to the listbox, rows are `role="option"` with
  `aria-selected`; `aria-activedescendant` follows the arrows (it is empty until the first arrow press although the
  first row is already selected). The page behind is `aria-hidden`. Tab cannot leave; Esc, a click outside and a
  second ⌘K close it; focus returns to the element that had it (the header button, a link). After a jump focus is on
  `<body>` of the new page. No close button — matters on touch and for screen-reader users on phones (A4a-27).
- **Shortcuts overlay**: `aria-modal="true"`, labelled by its title, focus in the filter, Tab stays inside, focus
  returns to the opener. The page behind is not inert and can still scroll.
- **WCAG 2.1.4 (level A)**: single-character shortcuts cannot be switched off or remapped (A4a-05). `r` replaces the
  page being read.
- **Search page**: status line is `aria-live="polite"` (it also announces the wrong "0 results" flash, A4a-13). The
  box has a name; the tabs are `role="tab"` without tabpanel or arrow keys; about 60 filter stops lie between the box
  and the first result for Tab users; `↓` from the box is the quick way and is only mentioned on the empty page
  (A4a-12). Result cards are links with an `h2` each: a heading list of results (good). Focus rings on cards and tabs
  are visible in the three themes; the sort select and the box show focus as a border colour only.
- **Filters on a phone**: the button has `aria-expanded` but no `aria-controls`; the panel opens in the page flow and
  focus stays on the button (A4a-11).
- **Verse of the day**: Devanagari carries `lang="sa"`; the card is an `article` with an `h2`.
- Not done: a real screen reader (NVDA, VoiceOver, TalkBack), speech input, a real phone keyboard, 200 % zoom.

## (d) Figures the report can quote

- Index: **52,624 records, 0 duplicate ids** — 20,301 verses (= stage-3 verse files), 23,773 passages of 3,854 talks,
  6,582 letters, 402 book chapters, 1,566 songs (1,547 with stanza anchors). 11,530 files, 101,318,676 bytes
  (96.6 MiB; `du` 118 MB). Filters: kind 5, book 49, author 95, collection 4, category 13, year 29 values (50 records
  undated). `place` is stored as data on 30,025 records (23,753 talk passages, 6,272 letters) and is not a filter.
  The knowledge layer is not in the index (0 records; deliberate per tracker 6.1).
- Counts: krsna = kṛṣṇa = KRSNA **29,330** (verses 6,612 · talks 19,947 · letters 1,638 · books 316 · songs 817);
  bhagavad-gita = bhagavad-gītā 13,217; caitanya 15,000; surrender 3,423 (755 · 2,335 · 139 · 138 · 56); mercy 3,783;
  radha 2,476 (songs 335); "back to Godhead" as a phrase 2,459; dharmaksetre = धर्मक्षेत्रे 112; कृष्ण 29,330; ॐ 1,731.
  Everyday spellings: Krishna 3,759 · vrindavan 845 (vrndavana 6,455) · chaitanya 89.
- Filters on "surrender": Talks 2,335 → Conversations & other talks 1,123 → Class 423 → 1976: 97; year 1976 alone 353.
- Date sort on "surrender": 2,472 dated results (talks 2,335, letters 137), oldest 13 Jul 1947, newest 2 Nov 1977.
- Layout shift (CLS): `/search?q=surrender` 0.0001–0.0003 desktop and tablet, 0.016 phone; empty `/search` 0.052
  desktop, 0.093 tablet, 0.0009 phone. No sideways scroll in any of the 18 combinations; no console error.
- Phone, filters open: the panel is 1,617 px tall and the first result starts 861 px down; the sticky block (box,
  status, tabs) is 177 px of an 812 px screen.
- Search times shown by the page itself ("· N ms"), all on the shared machine and therefore not speed findings:
  surrender 141–564 ms once the index is loaded (load 5–40); krsna 6.3 s as the first search of a visit at load 50.
- Verse of the day: pool 200 verses (SB 98, Bg. 94, Cc. 7, NoI 1), changes at local midnight.
- Surprise pools checked offline: every id in the talks list (3,854), the letters list (6,582), all chapter verse
  lists and the 200 most-cited verses has a source file.
- Source category `regular_class` ("Class"): 2,211 talks — SB 939, Bg. 455, Cc. 130, and 687 in "Conversations &
  other talks", 200 of which have titles that say conversation, darśana, meeting, discussion or press.

## (e) What could not be checked, and why

- **Speed** on a calm machine (cold first search, time to first result): the machine was at load 8–54 throughout; the
  figures above are only what the page printed.
- **The lost-letters and Enter-bounce faults on a calm machine**: both come from the same 220 ms timer and were seen
  only under CPU throttling or heavy load (and once in the project's own behaviour test run by A11). They should be
  tried once more on a quiet machine with a real phone or 4× throttling.
- **The live site** (signed in): not allowed. Whether Pagefind loads behind the access pass was not seen by me.
- **Real phones and tablets**: touch, the on-screen keyboard over the palette, iOS zoom on focus (the fields are 16 px,
  so it should not zoom), "enter" key labelled "search".
- **Screen readers and speech input** (see (c)).
- **Firefox and Safari**: Chromium only. Pagefind's workers and the CSS used are standard, but `/` and `'` quick find
  in Firefox and ⌘K in Safari were not tried.
- **`VITE_PAGEFIND_BASE`** (index served from another address) and a rebuild of the index: generators must not be run.
- **The filter boxes inside the dictionary** (5.3 dictionary half): A1b.
- `e` on a chapter page: pressed once, no visible change measured; not followed up.

## (f) Five upgrade ideas for later stages (also as `idea` findings)

1. **Place filter and place chips** — the place is already stored on 30,025 records; make it a Pagefind filter and
   show "London · 204 talks" style chips; link the Globe and place pages to "search in this place".
2. **One row per talk** — group the passages of one talk ("3 passages in this talk") and say "Talk passages" where
   passages are counted; the same grouping in the palette.
3. **Word search and meaning search side by side** — a switch on `/search` ("exact words | close in meaning"), and
   "nothing found — try it by meaning" in the empty state; both in the palette.
4. **A daily verse that belongs to the day** — "On this day in 1973 Śrīla Prabhupāda spoke on Bg. 2.13 in New York":
   the talks carry the date and the verse; fall back to a date-seeded draw over all verses.
5. **Search from where you are** — "Search in this book / this talk series / letters to this person" links on reading
   pages (the filters exist: book, collection, year; a person filter would be new), plus recent and saved searches on
   the empty search page and in My Atlas.
