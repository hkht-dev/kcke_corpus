# A7a — Songs (area A7): notes

Reviewed commit `4274632bd` on my own build (`http://127.0.0.1:4913`); the main findings and every check still open
at 02:27 UTC were run on the newest plain build (`:4931`, commit `1814c1f3c`). `src/features/songs/**`,
`scripts/build_songs.py`, the songs index and the stage 3 song files are byte-identical in both commits (`diff -rq`
against `S/src-new`); the release 12 text in tracker rows 13.2 / 13.3 describes code that was already in the reviewed
commit. Every finding carries `recheck`. All evidence is in `S/agents/A7a/`. Result: 36 findings (1 critical — A7a-01,
rated so by the brief's wording "sacred text attributed wrongly" — 16 medium, 19 low; 5 of them ideas).

## (a) What I checked

| What | How | Evidence |
|---|---|---|
| Data: 1,566 stage 3 song files against the index (27 files) | `data_check.py`, `data_check2.py`, `orphan.py` (Python, independent of the app) | `data_check.json`, `per_song.json` |
| Every song file answers from the server | 1,566 requests to the newest build: all 200, JSON | `http_songs.txt` |
| The app's own parser on every song | `parser.mts` (lib.ts lines 90–212 copied unchanged) + `parse_all.mjs` | `parse_all.json` — 10,918 stanzas, 0 words unaccounted for |
| Text on screen = stage 3 file, 14 songs (1440 px, dark, both views, word-for-word on) | `fidelity.cjs` | `fidelity.json`, `shots/fid.*.png` — 679 lyric lines, 172 translation paragraphs, 37 word-for-word blocks, 46 verse-file texts: all equal, order and numbering right |
| Layout, console, requests: 10 routes × 1440 / 768 / 375 px × dark / light / sepia = 90 | `S/tools/pw.cjs matrix` | `shots/m1/matrix.json`, `shots/m1/*.png` — no sideways scroll, no console error, no failed request, no unnamed control |
| `/songs` (tabs, deep links, search, filters, order, virtual list through all 1,566 rows, Random song, Back) | `t_library.cjs`, `t_library2.cjs` (1440, 375 px) | `res_library*.json` |
| `/songs/:id` (switch, word-for-word, stanza addresses, previous/next, Also in, `?book=`, source link) | `t_song.cjs` (1440, 375 px) | `res_song_*.json` |
| Sing-along (open, close, Esc, Back/Forward, reload, text size, reduced motion, focus, wake lock, clipping) | `t_sing.cjs`, `t_sing2.cjs` | `res_sing*.json`, `shots/sing*.png` |
| Bookmark → `/me`, highlight (saved, repainted after reload), copy with citation, print | `t_connect.cjs`, `t_hl.cjs` | `res_connect_*.json`, `res_highlight.json`, `shots/song-print.*` |
| Newest build: 8 findings re-run; unknown ids (8 addresses); palette (4 titles); `/search` Songs tab (title, lyric line → `#st2`); home teaser (1440, 375); coverage pages (1440, 375); colours by computed style in three themes; **all 26 songbook and all 94 author pages** opened and counted | `t_final.cjs` | `res_final_*.json`, `res_pages.json`, `final.log` |
| Newest build: 8 special pages (marked duplicate, no text, author not named, Śrīla Prabhupāda's author page, "Other songs", 104-stanza song, English poem, verse-linked song) at 375 dark and 1440 sepia | `t_special.cjs` | `res_special.json`, `shots/sp.*.png` |
| Share card from a song; Tab order and focus ring on a song page (1440, 375) | `t_share.cjs`, `t_walk.cjs` | `res_share.json`, `res_walk.json`, `shots/sharecard.*.png`, `shots/focus-bookmark.*.png` |
| Doubled songs (every pair), author variants, purport talks ↔ songs | `dupall.py`, `dupsim.py`, `purports.py` | `dupall.json`, `dups_authors.json`, `purports.json` |

Screens looked at by eye (about 30): library, authors, A–Z, songbook, author, song, long title, sing-along, coverage,
status page, print, unknown song, home teaser, duplicate notice — across 1440 / 768 / 375 px and the three themes.

Passes worth recording: counts on screen = index = files everywhere; "kṛṣṇa" = "krsna" (197 songs); Devanagari
query works; `<script>` and 600-character input are harmless; letter, mood and rāga filters and "Clear filters";
stanza addresses open clear of the sticky bars at both widths; previous / next follow the songbook order; "Also in"
keeps the songbook context; the marked duplicate says so and shows the primary's stanzas; bookmark shows as "Song" on
`/me`; highlights on lyric and translation survive a reload; palette and search land on the song / the stanza;
coverage says plainly "None of the 1,566 songs has its knowledge file yet: 1,547 are waiting, and for 19 none is
planned"; search by meaning says "songs are not included".

## (b) Design rules R1–R12 for the songs pages

| Rule | Verdict | Evidence |
|---|---|---|
| R1 one of each part | fail (small) | own `Segmented` and `Crumbs` in `src/features/songs/parts.tsx:30-58` beside the shared ones (A7a-10) |
| R2 one colour per collection | **fail** | `--c-songs` is used nowhere in `src/features/songs/**`; measured: 0 elements in the songs violet, 54 in the accent on a song page, all three themes (`res_final_colour.json`) (A7a-11). `--c-convo`: no use in songs |
| R3 page title through `PageHeader` | partly | library, songbook, author: yes; song page: own h1 (`SongPage.tsx:81`); unknown songbook / author: no h1 (A7a-12, -31) |
| R4 `.h-section` / `.h-card` / `.eyebrow` / `.label` | partly | hand-made 11 px labels and uppercase "Provenance" (A7a-12) |
| R5 cards `.card` with p-4/5/6 | pass | songbook, author, previous/next and provenance cards |
| R6 buttons `.btn`, one primary per view | pass with a remark | "Random song", "Sing along", "Close" are the one primary each; word-for-word toggle and − / + are hand-made |
| R7 selected = the tab look | pass | tabs, letter bar, switch use the accent look |
| R8 `<KgNotice/>` on AI-extracted content | n.a. | songs have no knowledge layer; marker "Knowledge file: not extracted yet"; the notice stands on the two coverage pages though nothing is extracted (remark in A7a-33) |
| R9 states (loading / empty / error) | pass with a remark | empty search, unknown songbook / author / song each say so; the unknown song shows a raw "404 /corpus/…json" line (A7a-31) |
| R10 themes | pass | dark, light, sepia readable on all 10 routes and the special pages |
| R11 motion | pass | sing-along and page behave the same under reduced motion; nothing animates |
| R12 phones (44 px, 12 px, one-row toolbars) | **fail** | documented in the tracker: view switch 32, word-for-word 36, By title 32, mood chips 23, two-row toolbar; further: stanza number 36, strip 32, select 36, sing-along − / + 40, stanza numbers 11.6 px, third tab off screen, teaser link 20 px (A7a-05, -08, -09) |

## (c) Accessibility
- No unnamed control and no unlabelled input on 10 routes × 9 (matrix). Stanza number links are named "Stanza N
  (link)"; the refrain mark has `aria-label="Refrain"`; the tabs answer the arrow keys.
- Sing-along says `aria-modal` but does not hold the focus and does not give it back (A7a-06) — re-run on the newest build.
- The songs' own switch is a `radiogroup` without arrow keys (A7a-10).
- Unknown songbook / author pages have no h1 and keep the general tab title (A7a-31).
- “Save” and the marker's “Status” link switch the focus ring off (A7a-35). At 375 px a control focused by keyboard can
  sit partly under the bottom bar (“Word for word” at 742–778 px of 812) — seen once, not raised.
- Lyrics carry no language mark (`lang`), so a screen reader reads the transliteration by English rules — not raised
  as a finding (the data does not name the language of every song).

## (d) Figures measured (all by script)
- Song files 1,566 = index entries 1,566 = files served 1,566; index files 27 (6 are read by the app); stanzas
  10,918; words 683,786; named authors 93 (+314 songs without); songbooks 26 (99 songs in two, 5 in three: 1,678
  places); moods 8 on 503 songs; rāgas 86 on 406 songs (from the subtitle; the `raga` field itself is filled on 27).
- Grades: translation S5 on 1,566; lyric S3 1,093 · S5 319 · S1 70 · P0E 53 · S4 18 · CULT2 11 · D1 2.
- Stanza kinds: own text 9,796 · translation from a verse file 553 · lyric and translation from a verse file 363 ·
  lyric from a verse file 174 · no translation 31 · empty 1. 950 stanzas without a lyric in the file, 953 without a
  translation, 940 with neither (916 of them with a verse link). 19 songs have no text of their own (15 link only,
  2 marked duplicates, 2 not extracted); 22 have no translation of their own; none is title-only.
- Word-for-word in 669 songs: 54,154 pairs — 23,002 with "—", 18,700 with " - ", 3,743 with "–", 8,709 with none.
- Doubled text: 39 pairs share ≥ 3 lyric lines and ≥ half of the shorter song; at least 12 are the same song twice.
- Titles: 764 of 1,566 without diacritics; 823 songs have a subtitle, 123 of them with the raw prefix "Song_". Hindi title missing on 51 songs. 235 songs marked "(attributed)".
- Verse links: 1,141 verse units linked from songs, all resolve; the 930 links that supply a translation point into
  Bhagavad-gītā As It Is (574), Śrīmad-Bhāgavatam 1–10.10 (324) and Śrī Caitanya-caritāmṛta (32). Every source address is on one outside site.
- Stage 4: 0 of 1,566 songs have a knowledge file; 19 are marked "not planned".
- Talks: 12 of kind `song_purport`; about 40 titles with "Purport to" / "Bhajan" / "Prayers"; at least 16 songs match.
- CLS (newest build, 1440 px): `/pipeline/songs` 0.38; `/stage4/s/:id` 0.19 and 0.18; song pages 0.00–0.04.

## (e) Not checked, and why
- Wake lock (a browser without a screen refuses it), real touch gestures, paper printing, a screen reader.
- The signed-in site and the locked copy on `:4874` (no sign-in allowed; the songs pages are the same code).
- Text on screen against the file for more than 14 songs (the parser was run on all 1,566 instead).
- Tablet (768 px) by interaction — screenshots and layout figures only. Light and sepia by interaction — the same.
- The corpus atlas (row 13.6 says songs have no place there): code searched, page not opened.
- Row 13.5 beyond "links land on the song": ordering under "All", filters by songbook and author, 375 px.
- Whether the six pairs of author ids (A7a-17) are really one person — that is the owner's knowledge, not mine.
- The second layout matrix over the special pages in all nine combinations (replaced by 16 single loads, time).

## (f) Five ideas (also findings A7a-26 … A7a-30)
1. "Śrīla Prabhupāda explains this song": join his purport talks to the songs, both ways (A7a-26).
2. A real sing-along: one stanza in focus, refrain repeated, keys, optional slow scroll (A7a-27).
3. From a verse to the songs that sing it — `canon.json` is already there (A7a-28).
4. Find a song by any line; a page per rāga and mood (A7a-29).
5. A checked list of the ācāryas with diacritics, and doubled songs joined (A7a-30).
