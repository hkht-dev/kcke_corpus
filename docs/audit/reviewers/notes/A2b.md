# A2b — Letters, people, correspondence network (area A2)

Final version, 6 Dec 2026, 02:31 UTC. Paths are relative to `/tmp/claude-0/s/691897617006/scratchpad/audit/`.

- First pass: reviewed commit `4274632bd` on port 4904.
- Second pass: newest plain build `c2ee82182` on port 4932 (releases 11–13). The letter and people pages changed
  there, so everything about them was tried again and every finding carries `recheck`. `src/features/network/` is
  not in the diff: its findings were not run again (said so in each `recheck`); only load, title and layout shift
  were measured again.
- Release 14 (`1814c1f3c`) changed the sign-in page, the page head and documents only (tracker rows 12.6, 16.2):
  nothing of this area. Rows 11.6, 4.1 and 4.3 were judged against the newest text (11.6 changed in release 12–13;
  4.1 and 4.3 did not).
- Result: 40 findings — 0 critical, 0 high, 9 medium, 31 low (6 of the low ones are ideas; 2 are fixed on the new
  build and kept with `recheck`). 3 matrix rows, 5 routes.

## (a) What was checked

| Route | Widths × themes | Script → result |
|---|---|---|
| `/letters` | 1440 dark · light · sepia; 768 dark · light · sepia; 375 dark · light · sepia | `agents/A2b/letters_list.cjs` → `letters_list.desktop.json`, `letters_list.phone.json`; new build `recheck.cjs` → `new/recheck.json` |
| `/letters/:id` (14 letters, 3 unknown ids) | 1440 light and dark; 375 sepia and dark | `letter_page.cjs` → `letter_page.desktop.json`; `verse.cjs` → `verse.json`, new build `new/verse.new.json` |
| "Close in meaning" on letters (new build only) | 5 letters at 1440 light; 3 at 375 dark, 1 at 375 sepia | `meaning.cjs` → `new/meaning.json`, pictures `shots/new/meaning_*.png` |
| `/people` | 1440 dark; 768 light; 375 sepia and light | `people.cjs` → `people.desktop.json`; `extra.cjs` → `new/extra.json` |
| `/people/:slug` (9 people, 3 unknown slugs, 1 encoded `../`) | 1440 dark and light; 768 light; 375 sepia and light | `people.cjs`, `extra.cjs`, `focus2.cjs` → `new/focus2.json` |
| `/people/network` | 1440 dark · light · sepia; 768 sepia and light; 375 dark · light · sepia | `network.cjs` → `network.desktop.json`; `net_theme.cjs` → `net_theme.json` |
| Layout shift, three fresh visits per route | 375 and 1440, both builds | `cls.cjs` → `cls_phone.json`, `new/cls_phone.new.json`, `new/cls_desktop.new.json` |

Every number on the list screens was compared by script with `public/index/letters.json`, `people.json`,
`people/*.json` and `network/*.json` (read only). Data checks against the stage 3 letter files (read only):
`agents/A2b/undercount.json`, `missed_in_groups.json`, `name_variants.json`, `raw_vs_index.json`,
`recnet_expected.json`. Pictures: `agents/A2b/shots/` (new build: `shots/new/` and the `phone_*`, `tablet_*`
files), `agents/A2b/matrix/`, `agents/A2b/m_phone_sepia/`, `agents/A2b/m_desktop_dark/`. About 45 pictures were
looked at. Shared results used: the crawl `agents/A10a/crawl.jsonl` for who links to whom.

What works and equals the index (both builds unless said): 6,582 letters · 1,834,296 words · 87 places · 31 year
totals · 29 years and 88 places in the pickers · A–Z counts · five sort orders · "Without knowledge layer (44)" ·
text search · time lens (1973 = 444 letters; 1969 = 265 people) · deep links with reload · calendar cell → day →
Back keeps the filters. People: 2,316 / 1,803 / 758, top 12, 150 bubbles, cards. Person: figures, tabs, feed in
date order (also letters and talks interleaved), month picker, chart click, lens. Network: 471 people, 1,034
ties, hubs, search, panel, year sliders, thresholds (1,929 / 1,034 / 353 / 103 ties), zoom buttons, the table of
60 recipients cell by cell, three themes and phone. No console error and no failed request on any of these pages
except the two extra 404s of an unknown letter id.

## (b) Design rules R1–R12

| Rule | Verdict | Evidence |
|---|---|---|
| R1 width | pass | All five routes are wide pages; at c2ee82182 the loading fallback is wide too (`src/features/letters/routes.tsx`), so nothing changes width while loading; the letter text keeps its own 46 rem column. |
| R2 colour | pass, one exception | Stamps, dots, counts and the correspondence side of the network use the letters colour; talks the talks colour; people are neutral chips; the bubbles of `/people` are tinted with the letters colour (their size is the number of letters) and ringed in the talks colour when the person is heard in talks — both colours mean their collection (`PeoplePage.tsx:146`). Exception: the airmail stripe of every letter card mixes in `--c-books` (`LetterCard.tsx:12`, A2b-21). "Close in meaning" dots use the collection colours. |
| R3 / R4 headings, labels | pass | h1 through `PageHeader` on all five; menu label = h1 on Letters and People; the network has four names (A2b-15). "Close in meaning" is an `h2.label` inside its card. |
| R5 cards | pass by eye | Same radius, border and padding across the screens; the envelope card is hand-built (`LetterCard.tsx:27`) but looks like `.card`; no stray shadows seen. |
| R6 buttons | pass | Header actions are `.btn` ("People", "People network", "Constellation"); the one primary button of the area is "Open page" in the network's side panel (`NetworkPage.tsx:212`); the letter and people screens have none; no hand-made accent buttons seen. |
| R7 selected state | pass | Show / Order / sort / A–Z / threshold all use the tab look (`shots/new/focus_next_control.satsvarupa.desktop.light.png`). |
| R8 AI notice | pass | By code: the letter page mounts `KnowledgePanel` (`LetterPage.tsx:198`), which renders `<KgNotice/>` (`src/features/kg/panel/KnowledgePanel.tsx`; its wording belongs to the knowledge-layer area); letters without a knowledge file show "Knowledge file: not extracted yet · Status" (seen). "Close in meaning" shows no AI-extracted text and says so in its own line ("a statistical ranking computed from the texts, not an interpretation") — right. |
| R9 measure | **fail** | The display face runs 13 lines at 375 px and 5 at 1440 on a letter to twelve people, and on the "person" page of a group address (A2b-11). |
| R10 stat tiles | pass | The four figures of a person page are `<Stat>` with `tone` letters / lectures and the number in ink (`PersonPage.tsx:152-159`). |
| R11 charts | pass, one nit | Calendar, month chart of a person (letters up, talks down, one scale, legend) and the year cells of the table have title, unit and legend, linear lengths. Nit: the bars above the network's year slider (heading "Period", year ticks) do not say what they count. |
| R12 phones | **fail** | Calendar year labels 34×16 px, stamp text 11 px (A2b-10); network slider thumbs 24 px; names cut in the phone table (A2b-29); the person toolbar takes three rows (A2b-40). Pass: header controls 44 px, "Close in meaning" rows 51–87 px with text ≥ 12 px, "Search by meaning →" 44 px, no sideways scroll on any page. |

## (c) Accessibility notes

- Verse drawer from a letter: opens with Enter, Space and click, has a name ("Verse Bg. 7.14"), Esc closes, focus
  returns to the citation — but Tab leaves the drawer after four stops and walks the page behind it, at 1440 and
  375 px, on both builds (A2b-28, WCAG 2.4.3 Focus Order).
- Number of Tab presses: 47 to the search box of `/letters` (31 of them calendar years), 60 to the first letter
  card; 37 to the search box of `/people`; 36 to the Month picker of a person page. A skip link exists.
- Focus marks: clear 2 px ring on links, buttons and segmented controls; a letter card shows focus by a 1 px
  border colour change only (weak but visible); the Month picker shows nothing (A2b-38, WCAG 2.4.7); search box
  and select on the network are weak (A2b-27).
- Calendar years are `role=button` with a name ("1950: 1 letters. Filter to this year" — plural wrong; the three
  empty years 1948, 1954, 1959 can be chosen and give an empty list) (A2b-09).
- The network graph is a canvas with `role=img`; search box, side panel and the table of 60 are the keyboard
  ways in, but there is no full list of the 471 people (A2b-27). Of the 150 bubbles on `/people`, 12 are Tab stops.
- Cited verses are `span role=button` (Enter / Space): usable, but with no address they cannot be opened in a new
  tab or copied.
- "Close in meaning": `section` named by its heading; each row carries a hidden word for its kind ("Letter:",
  "Verse:"); links reachable by Tab with the ring (`shots/new/meaning_focus.desktop.light.png`). The ← → keys
  still turn to the next letter while a link of the block has focus (by design of the letter page).
- Not measured: contrast with a tool (labels were readable by eye in three themes), screen reader, reduced motion.

## (d) Measured figures

Layout shift (largest session window, 2.5 s after load, three fresh visits):

| Route | 375 px at 4274632bd | 375 px at c2ee82182 | 1440 px at c2ee82182 |
|---|---|---|---|
| `/letters/LTR_19470712_MAHATMA_GANDHI_001` | 0.0031 · 0.0031 · 0.0063 | 0.0002 ×3 | 0 · 0 · 0.0001 |
| `/letters/LTR_19681017_RAYARAMA_001` | 0.2376 · 0.2486 · 0.2486 | 0.0002 ×3 | — |
| `/letters/LTR_19730430_LYNNE_LUDWIG_001` | — | 0.0002 ×3 | — |
| `/letters` | 0.5899 ×3 | 0 ×3 | 0.0001 · 0.0001 · 0 |
| `/people` | 1.0723 ×3 | 0 ×3 | 0 ×3 |
| `/people/satsvarupa` | 1.0723 · 1.1316 · 0.2264 | 0.0009 ×3 | 0 · 0.0001 · 0 |
| `/people/network` | 0.6594 · 0.1685 · 0.3591 | 0.1318 · 0.1685 · 0.6594 | 0.8026 · 0.7627 · 0.8027 |

The Gandhi letter never showed the 0.71 the old HANDOFF named (first pass 0.003–0.006); on the new build the
row's "0.000" holds. The network is the one screen of this area that still jumps (new HANDOFF §6 lists it as left).

- Recipient picker: 342 people counted too low by 521 letter–person pairs; 179 recipients not offered (1,624 of
  1,803); e.g. Bhavānanda 34 in the picker, 48 on his page (A2b-04).
- Joint addresses: 399 letters look addressed to several; 296 appear on more than one person page; 103 are kept as
  one "person"; 158 person pages miss 237 pairs. Nine addressee lists are cut at 242 characters in the source.
- Names: 54 groups of people who differ by a title only, 46 by spelling; 243 entries carry merged aliases;
  "Unknown" has 22 letters; 77 group or joint addresses count as people.
- Word counts leave out the postscript field on 1,270 letters (50,611 words); 67 letters have their text there
  (one shows "3 words" for a letter of 534).
- "Written in reply" chip on 4,691 letters (placeholder in the source); `recipient_location` empty on all 6,582,
  `recipient_address` filled on 4,159.
- Network: 471 people and 1,034 ties on the page (tracker: 494 and 1,062); 97 knowledge-file requests in one
  session of the letters list (the row's known limit 14.8).
- Long addressee: h1 468 px (13 lines) at 375 px, breadcrumb 144 px, letter text from 1,073 px; 5 lines at 1440.
- "Close in meaning" (5 letters, 40 rows): always 8 rows, never the letter itself; 0 requests before scrolling
  near it, then 3 (manifest, labels, one neighbour file); layout shift over the whole visit 0–0.0004; heading
  11 px at 1440 and 12 px at 375, provenance 12 px, row titles 14 px, second lines 12 px. Landings: letter → the
  letter; verse → the verse; talk → the talk at the named part (`#S02`); book → the chapter top, no anchor
  (A2b-31); "Search by meaning →" → `/meaning`. The block does not follow the time lens (it shows the closest
  passages of all years) — noted, not a finding. The heading says "meaning", the line under it says "the most
  similar words": the line is the exact one (tracker 6.4: the ranking is mostly a word score), so the two pull
  slightly apart — an observation for the owner, not a finding. Names of addressees appear in it as elsewhere (see A2b-12).

## (e) Not checked, and why

- On the network: Ctrl+wheel and pinch zoom, dragging a single circle, dragging the slider thumbs by touch
  (pointer gestures the script could not make reliably on a loaded machine); the interactions were not run again
  on the new build because the code is identical.
- A screen reader, contrast measured with a tool, reduced-motion behaviour.
- The locked copy (`:4874`) and the live site for this area — left to the lock agents; nothing was signed in.
- Letter pages: 14 of 6,582 by hand plus the shared smoke run; the quality of the "Close in meaning" ranking was
  only looked at on 5 letters.
- Width 768 px: pictures of each screen looked at (person page in two columns, network with its controls above
  the graph — nothing broken) and no sideways scroll; the scripted interactions ran at 1440 and 375.
- Timings (left to the quiet-machine figures in `shared/perf/`), the embed dialog's content, bookmarks across
  devices, the constellation pages themselves (another area).
- Owner question, not a defect (A2b-12): the letters name living people, sometimes with legal names in brackets,
  with health, family and money matters; the site is private, and whether names should be shown as they are in
  the source is the owner's decision.

## (f) Five best upgrade ideas (also as `idea` findings)

1. **A2b-33 — every recipient of a letter in the index**: right picker counts, a filter "addressed to several",
   "written to together" as a second kind of tie in the network.
2. **A2b-32 — a reviewed table of who is who**: one page per person, variants and former names folded in, groups
   and offices marked as such.
3. **A2b-35 — the correspondence as a thread**: "answers your letter of …" read from the first lines, in place
   of the empty "Written in reply" chip.
4. **A2b-36 — join the person page and the network**: an address for "this person in the network", the partners
   on the person page, the talks behind a tie (and a behaviour test for the network on the way).
5. **A2b-34 — dates the texts already hold**: the month in the place field, the acknowledged date of undated
   letters, shown as inferred. (Sixth: A2b-37, where the letters went — the recipient's town from the address.)

## For the orchestrator to verify again

- A2b-01: fixed on three screens, still present on `/people/network` (0.13–0.66 at 375 px, 0.76–0.80 at 1440).
- A2b-02 and A2b-03 are fixed at c2ee82182 (kept with `recheck`).
- A2b-04 (picker counts) and A2b-28 (drawer lets Tab out) were each seen on both builds.
- Network findings (A2b-15, 16, 26, 27, 29) rest on the first build plus the unchanged code.
