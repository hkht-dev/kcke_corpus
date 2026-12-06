# A1b — Language and highlights (area A1): notes

Reviewed build: commit `4274632bd` on `http://127.0.0.1:4902` (production build, no lock). Scratch folder with all
scripts, logs, screenshots and downloads: `/tmp/claude-0/s/691897617006/scratchpad/audit/agents/A1b/` (below: `E/`).
Tracker rows: 1.2, 1.5, 5.1, 5.2, 5.3, 8.5. Row 5.3 was judged against the new row text (only its status changed).
Nothing of this area changed in the later commits (releases 11–14 touch talk, letter and people pages, the time lens,
the logo, the sign-in page and documents). Re-checked on the build of `c2ee82182` (port 4931): search figures of row
5.3, the dictionary's handling of Devanagari, highlighting and citing on a talk and a letter page (`E/supp2.json`,
`E/supp4.json`). The two tracker sentences of A1b-13 were read again in the newest documents (`S/docs-r14/`).
28 findings: 1 critical, 2 high, 10 medium, 10 low, 5 ideas (filed as medium).

## (a) What was checked

- **Data, by script (read-only):** dictionary index against a recount over all 20,301 verse files (words, letter
  counts, verses per word, the 60-verse cut, meanings, raw markup); sloka index (rows, distinct verses, speaker
  lines, cut lines); the page's own word-for-word matcher run over the whole corpus; every word-for-word
  "Dictionary" link resolved against the index; translators and editions; translations that open with a quotation
  mark. Files: `E/data_check.json`, `E/data_check2.json`, `E/synmatch.json`, `E/synlink.json`.
- **Nine looks per address** (dark, light, sepia × 1440, 768, 375 px; 72 screenshots, overflow, layout shift, console,
  small targets): `/dictionary`, `/dictionary/dharma`, `/dictionary/kṛṣṇa`, an unknown word, `/slokas`,
  `/me/highlights`, `/verse/BG_2_13`, a talk. `E/matrix/matrix.json`, `E/matrix/*.png`.
- **Dictionary and sloka index in the browser** (`E/dict.desktop.json`, 87 steps): letters, sort, filter with and
  without diacritics, capitals, `Krishna`, Devanagari, script injection, 300 characters, Meanings mode, deep links,
  Back, the virtual list to its last row, keyboard; word pages for dharma, kṛṣṇa (four spellings and
  percent-encoded), ca (2,175 verses), a rare word, an unknown word, Devanagari, markup in the address; links of
  the word page, the side panel, bookmark (`E/word2.desktop.json`).
- **Living word-for-word** on desktop and at 375 px with touch (`E/wfw.desktop.json`, `E/wfw.phone.json`): hover,
  click, tap, Tab / Enter / Esc, popover placement, six verses including Bengali and joined verses.
- **Highlights and notes** (`E/hl.desktop.dark.json`, `E/hl.desktop.light.json`, `E/hl.phone.light.json`,
  `E/supp.light.json`, `E/supp2.json`, `E/supp3.json`): mouse drag and programmatic selections on a verse (translation, purport, word-for-word,
  transliteration, Devanagari), a talk, a letter, a prose chapter, the knowledge panel; four colours; note; reload;
  popover of a stored highlight; `/me/highlights` (filters, search, copy, edit, delete + undo, delete all, Markdown,
  JSON, import of a good, a broken and a hostile file); "Open in context"; touch emulation at 375 px (touch
  `pointerdown` + programmatic selection, the events the code listens for).
- **Share cards and citations** (`E/share.desktop.json`, PNG files in `E/downloads/`, eight of them looked at): verse
  card in three palettes and three shapes, download, "Copy image", twelve verses (long, Bengali, disciples'
  translation, Invocation, joined verses) and a sample of 18 verses spaced evenly through the corpus in all three
  shapes (`E/supp.light.json`); quote card in dark, light, sepia, long passage, talk; clipboard read for seven verse
  citations and for toolbar citations.
- **Forgiving search** (`E/search.json`): `krsna`, `kṛṣṇa`, `KRSNA`, `Krishna`, `bhagavad-gita`, Devanagari on the
  search page and in the palette.

## (b) Design rules R1–R12 in this area

| Rule | Verdict | Evidence |
|---|---|---|
| R1 width | pass (by eye) | `/dictionary` and `/dictionary/dharma`, `/slokas` keep one width — `E/matrix/dictionary.desktop.dark.png`, `E/matrix/dictionary-dharma.desktop.dark.png` |
| R2 colour | **fail (one place)** | The verse share dialog prints its error text in the letters colour: `src/features/reader/ShareCard.tsx:159` (`text-letters`); the quote card uses `text-danger` (`QuoteCard.tsx:278`) — A1b-25. Book colours on the word page chart are the collection colours (pass). |
| R3 / R4 headings and labels | pass | h1 through `PageHeader` on all four pages; section headings `.h-section` (`WordPage.tsx:103`); the dictionary's h1 equals the menu name "Sanskrit dictionary"; "Śloka index" likewise |
| R5 cards, shadows | **fail (one place)** | `ShareCard.tsx:92` uses `shadow-2xl` and `:90` `bg-black/60`; the quote card uses `shadow-e3` and `--scrim` (`QuoteCard.tsx:202-204`) — A1b-25 |
| R6 buttons | pass | One primary button per dialog ("Download PNG"); header actions are `.btn` (`Dictionary.tsx:124`, `Slokas.tsx:49`) |
| R7 selected state | pass | Letter tabs, Sanskrit / Meanings, palette and shape options use the shared selected look (matrix screenshots; `E/shots/share-verse-dialog-desktop.png`) |
| R8 AI notice | **fail** | The knowledge panel itself carries `<KgNotice/>`, but AI text highlighted there is shown on `/me/highlights`, copied and exported with no notice (A1b-01; `E/shots/supp-list-light.png`, `E/downloads/export-dark.md`); the quote card prints its own wording "knowledge layer — AI-extracted, pending review" taken from the section label (A1b-11) |
| R9 measure, quoted passages | pass | Quote card and list cards set quotations in the serif face; purport measure unchanged by the highlight paint |
| R10 stat tiles | pass (figures wrong) | Word page uses `<Stat>` (`WordPage.tsx:75-78`); the "Books" figure is wrong for 384 words (A1b-03), "Occurrences" counts verses (A1b-15) |
| R11 charts | pass in form, **fail in content** | "Where it appears" has title, caption and linear bars, but is drawn from the first 60 verses in corpus order (A1b-03) |
| R12 phones | **fail** | Word-for-word words 29 px high, popover link 16 px, verse reference 50 × 20, cloud words 17 × 31, selection toolbar buttons 31–35 px, list actions on `/me/highlights` 32 px, "Delete all highlights" 24 px (A1b-08; `E/wfw.phone.json`, `E/hl.phone.light.json`, `E/matrix/matrix.json`). Letter tabs, list rows, dialog options and menu items are 44 px. No sideways scrolling anywhere (0 px in all 72 looks); no text under 12 px found. |

## (c) Accessibility notes

- Word-for-word entries are real buttons with `aria-expanded`; focus shows the meaning, Enter pins the popover and
  moves focus to "Dictionary", Esc closes and returns focus (`E/wfw.desktop.json`). Each entry is its own Tab stop
  (14 on Bg. 2.13, 31 on Bg. 1.16–18) and Left / Right change the verse while a word has focus. Tab from the
  pinned popover's link sends focus to the page body and then to "Skip to content" (A1b-27, `E/wfw_focus.json`).
- The words of the verse itself cannot be focused (A1b-07).
- Letter tabs: 22 / 27 Tab stops, no arrow keys; the filter box has no focus ring (A1b-10).
- Verse share dialog: opens with focus on "Close share card", Esc returns focus to "Verse actions", but Tab leaves
  the dialog (A1b-09).
- Selection toolbar: cannot be reached by keyboard (the tracker says so); the note marker button (22 × 22 px) can,
  and opens the note. A click or a tap on painted words opens the highlight's popover (3 of 3 taps at 375 px,
  `E/supp3.json`); focus stays on the page body. At 375 px the toolbar lies over the two lines below the selection
  and lets the text shine through (`E/shots/hlp-toolbar-light.png`). Keyboard and screen-reader users cannot make a highlight (idea A1b-21).
- `/me/highlights`: filter chips are toggle buttons with counts in their names; delete has Undo; "Delete all" asks
  first. Console: no error on any page of the area except the failed requests for letters without a file (A1b-12).
- Layout shift far above 0.1 on the dictionary, word and sloka pages: the site footer is in view under the short
  loading state and is then pushed away (A1b-06, `E/word2.desktop.json`).

## (d) Measured figures

| What | Claimed | Measured |
|---|---|---|
| Dictionary words | 73,896 | 73,896 (recount from the verse files; every letter count equal) |
| Verses per word listed | at most 60 | max 60; 384 words have more (389 have exactly 60 listed); 168 hide at least one whole book; 43,924 of 237,343 word-to-verse links (18.5%) cannot be reached |
| `ca` / `kṛṣṇa` / `dharma` by book (page → data) | — | ca: BG 60 → SB 1,740, BG 234, CC 192, NOI 5, ISO 4 · kṛṣṇa: BG 8, SB 20, CC 32 → CC 389, SB 20, BG 8, NOI 2 · dharma: CC 22 → 65 |
| Meanings with raw `*` | — | 3,992 of 129,243 (3.1%), 3,235 words, 2,551 as first meaning; 5 headwords |
| Word-for-word pairs | — | 242,754 in the verse texts, 237,343 in the dictionary (5,411 repeats within a verse not counted) |
| Synonyms that light up nothing | "about 4%" (95.7% of 4,838 matched) | 3,404 of 242,769 = 1.40% (BG 2.49%, SB 1.87%, CC 0.78%); 2,861 verses (14.1%) have at least one |
| "Dictionary" links that resolve | — | 242,768 of 242,769 |
| Sloka first lines | 21,106 | 21,106 rows, 20,301 distinct verses (every verse has one; 618 verses have several, at most 8); 272 lines cut at 140 characters |
| Speaker lines in the sloka index | 839 | 925 (779 "uvāca", 86 "-ovāca", 60 "ūcuḥ") |
| Search `krsna` = `kṛṣṇa` | 29,330 each | 29,330 each (also `KRSNA`, `कृष्ण`); `Krishna` 3,711 |
| `bhagavad-gita` = `bhagavad-gītā` | 13,217 | 13,217 each |
| `धर्मक्षेत्रे` | 112, "Searched as dharmakṣetre" | 112, note shown; palette: 112 |
| First "Meanings" lookup | "downloads the whole dictionary" | 22 files, 9,063,263 bytes decoded |
| Layout shift | — | `/dictionary` 0.44 (desktop), 0.67–0.71 (tablet); word page 0.91 / 1.17 / 0.99; `/slokas` 0.21; verse page 0.0001 |
| Verse share card, attribution pushed below the card edge (4:5) | — | ISO_00 46 px, SB_10_13_035 18 px, SB_5_14_001 76 px, CC_MADHYA_23_051 89 px; 0 for BG_2_13, BG_18_66, SB_2_03_002, SB_5_09_009 |
| The same on 18 verses spaced evenly through the corpus | — | 4:5 (default): pushed for 8, text clipped for 6 · 1:1: pushed for 17, clipped for 12 · 9:16: pushed for 7, clipped for 1 |
| Citations from the toolbar | — | purport "Bg. 2.13, purport"; talk "Lecture BG 02.07-11 - New York, segment 2"; letter "To Mahatma Gandhi, letter to Mahatma Gandhi, 12 July 1947"; prose "The Second Morning Walk: April 19, 1973" (no book); knowledge panel "Bg. 2.13, knowledge layer — AI-extracted, pending review" — but "Bg. 2.13" alone from the list |
| Translations that open with a quotation mark | — | 4,058 of 20,301 (the citation adds a second pair) |
| Translator named | — | 20,272 verse files by Śrīla Prabhupāda; 29 (SB 10.13.35–64) "Disciples of A.C. Bhaktivedanta Swami Prabhupāda" — card and citation say so |

## (e) Not checked, and why

- **Sync of highlights to the account, sign-out, "Delete my data"** — needs a signed-in reader; no sign-in allowed.
- **A real phone**: the system's selection handles and its own selection menu (does it cover the toolbar?), the
  share sheet, saving a PNG to the photo library. Touch was emulated (touch `pointerdown` + programmatic selection).
- **The published site** behind the lock; fonts as served there.
- **Firefox and Safari** for the CSS highlight painting and for "Copy image" (Chromium only here).
- **Newest build** (ports 4931–4938): only row 5.3 and highlights / citations on a talk and a letter were tried
  there; everything else was seen on the reviewed build only (no file of the area changed).
- **Whether a first-time visitor lands on a highlight of a letter or prose chapter from an exported link** (these
  have no anchor): the same tab scrolled to it, which may be the browser restoring its position.
- **How many verses in all lose the attribution on the share card**: sample of 18 only.
- Highlights inside the verse side panel and the chapter view (documented: tied to one address) — seen once, not
  explored further.
- The song author and title shown without diacritics in a palette result, and raw link markup in a search snippet
  (`E/shots/palette-devanagari.png`) — outside this area, seen once, filed as A1b-28 for the neighbours to confirm.

## (f) Five best upgrades for this area (also filed as ideas)

1. **A complete word page** (A1b-18): per-book counts and all verses of a word, paged, with each verse's first line.
2. **One forgiving input everywhere** (A1b-19): Devanagari and common spellings (Krishna, Chaitanya) in the
   dictionary and the sloka index, with "Showing kṛṣṇa for “Krishna”".
3. **Find a verse by any line** (A1b-20): every pāda indexed, speaker lines skipped, all letters searched at once.
4. **Highlighting without a mouse** (A1b-21): "Mark this paragraph" on every paragraph and a keyboard route to the
   toolbar.
5. **Highlights that know their source** (A1b-22): section stored with each highlight; study-sheet export with full
   references; AI-extracted notes kept apart and marked.
