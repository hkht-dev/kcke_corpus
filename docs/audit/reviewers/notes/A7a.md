# A7a — Songs (area A7): notes

Reviewed commit `4274632bd` on my own build (`http://127.0.0.1:4913`); re-checked on the newest plain build
(`:4931`, commit `1814c1f3c`) where marked. `src/features/songs/**`, `scripts/build_songs.py`, the songs index and the
stage 3 song files are byte-identical in both commits (`diff -rq` against `S/src-new`; the release 12 text in tracker
rows 13.2 / 13.3 describes code that was already in the reviewed commit). All evidence is in `S/agents/A7a/`.

## (a) What I checked

| What | How | Evidence |
|---|---|---|
| Data: 1,566 stage 3 song files against the index (27 files) | `data_check.py`, `data_check2.py`, `orphan.py` (Python, independent of the app) | `data_check.json`, `per_song.json` |
| The app's own parser on every song | `parser.mts` (lib.ts lines 90–212 copied unchanged) + `parse_all.mjs` | `parse_all.json` — 10,918 stanzas, 0 words unaccounted for |
| Text on screen = stage 3 file, 14 songs (desktop, dark, both views, word-for-word on) | `fidelity.cjs` | `fidelity.json`, `shots/fid.*.png` — 679 lyric lines, 172 translation paragraphs, 37 word-for-word blocks, 46 verse-file texts: all equal, order and numbering right |
| Layout, console, requests: 10 routes × 1440 / 768 / 375 px × dark / light / sepia = 90 | `S/tools/pw.cjs matrix` | `shots/m1/matrix.json`, `shots/m1/*.png` — no sideways scroll, no console error, no failed request, no unnamed control |
| `/songs` (tabs, deep links, search, filters, order, virtual list through all 1,566 rows, Random song, Back) | `t_library.cjs`, `t_library2.cjs` (desktop, 375 px) | `res_library*.json` |
| `/songs/:id` (switch, word-for-word, stanza addresses, previous/next, Also in, `?book=`, source link) | `t_song.cjs` (desktop, 375 px) | `res_song_*.json` |
| Sing-along (open, close, Esc, Back/Forward, reload, text size, reduced motion, focus, wake lock, clipping) | `t_sing.cjs`, `t_sing2.cjs` | `res_sing*.json`, `shots/sing*.png` |
| Bookmark → `/me`, highlight (saved, repainted after reload), copy with citation, print | `t_connect.cjs`, `t_hl.cjs` | `res_connect_*.json`, `res_highlight.json`, `shots/song-print.*` |
| Newest build: re-check of the main findings; unknown ids; palette; `/search` Songs tab; home teaser; coverage pages; colours; all 26 songbook and 94 author pages | `t_final.cjs` (port 4931) | `res_final_*.json`, `res_pages.json`, `final.log` |
| Duplicates, author variants, purport talks ↔ songs | `dupsim.py`, `purports.py` | `dupsim.json`, `dups_authors.json`, `purports.json` |

## (b) Design rules R1–R12 for the songs pages

| Rule | Verdict | Evidence |
|---|---|---|
| R1 one of each part | fail (small) | own `Segmented` and `Crumbs` in `src/features/songs/parts.tsx:30-58` beside the shared ones (A7a-10) |
| R2 one colour per collection | **fail** | `--c-songs` is used nowhere in `src/features/songs/**`; pages are `--accent` (= the verses' gold in dark) (A7a-11); `--c-convo`: no use in songs |
| R3 page title through `PageHeader` | partly | library, songbook, author: yes; song page: own h1 (`SongPage.tsx:81`) (A7a-12) |
| R4 `.h-section` / `.h-card` / `.eyebrow` / `.label` | partly | hand-made labels `text-[11px]` and uppercase "Provenance" (A7a-12) |
| R5 cards `.card` with p-4/5/6 | pass | songbook, author, previous/next and provenance cards |
| R6 buttons `.btn`, one primary per view | pass with a remark | "Random song", "Sing along", "Close" are the one primary each; word-for-word toggle and − / + are hand-made |
| R7 selected = the tab look | pass | tabs, letter bar, switch use the accent look |
| R8 `<KgNotice/>` on AI-extracted content | n.a. | songs have no knowledge layer; the marker says "Knowledge file: not extracted yet" |
| R9 states (loading / empty / error) | pass | empty search, unknown songbook / author / song each have a plain message |
| R10 themes | pass | dark, light, sepia readable on all 10 routes (screenshots) |
| R11 motion | pass | sing-along and page work the same under reduced motion; nothing animates |
| R12 phones (44 px, 12 px, one-row toolbars) | **fail** | documented: view switch 32, word-for-word 36, By title 32, mood chips 23, two-row toolbar; further: stanza number 36, strip 32, select 36, sing-along − / + 40, stanza numbers 11.6 px, third tab off screen (A7a-05, -08, -09) |

## (c) Accessibility
- No unnamed control and no unlabelled input on 10 routes (matrix). Stanza number links are named "Stanza N (link)";
  refrain mark has `aria-label="Refrain"`; tabs answer the arrow keys.
- Sing-along dialog says `aria-modal` but does not hold the focus and does not give it back (A7a-06).
- The songs' own switch is a `radiogroup` without arrow keys (A7a-10).
- Lyrics are not marked with a language (`lang="bn-Latn"` / `sa-Latn`), so a screen reader reads the transliteration
  with English rules — not raised as a finding (the data does not say which language a song is in for all songs).
- Reduced motion: nothing to stop; smooth scrolling to a stanza is instant there.

## (d) Figures measured (all by script)
- Song files 1,566 = index entries 1,566; index files 27; stanzas 10,918; words 683,786; named authors 93 (+314 songs
  without); songbooks 26 (99 songs are in two songbooks, 5 in three: 1,678 places); moods 8 on 503 songs; rāgas 86 on
  406 songs (from the subtitle; the `raga` field itself is filled on 27 songs).
- Grades: translation S5 on 1,566; lyric S3 1,093 · S5 319 · S1 70 · P0E 53 · S4 18 · CULT2 11 · D1 2.
- Stanza kinds: own text 9,796 · translation from a verse file 553 · lyric and translation from a verse file 363 ·
  lyric from a verse file 174 · no translation 31 · empty 1. 950 stanzas without a lyric in the file, 953 without a
  translation, 940 with neither (916 of them with a verse link). 19 songs have no text of their own (15 link only,
  2 duplicates, 2 not extracted); 22 have no translation of their own; none is title-only.
- Word-for-word in 669 songs: 54,154 pairs, of which 23,002 use "—", 18,700 " - ", 3,743 "–", 8,709 none.
- Verse links: 1,141 verse units linked from songs, all resolve. Hindi title missing on 51 songs. Every source
  address is on one site (nandgramdham.org).
- Stage 4: 0 of 1,566 songs have a knowledge file; 19 are marked "excluded".
- Talks: 12 of kind `song_purport`; about 40 titles with "Purport to" / "Bhajan" / "Prayers"; at least 16 songs match.

## (e) Not checked, and why
- Wake lock (the browser without a screen refuses it), real touch gestures, real printing on paper, a screen reader.
- The signed-in site (not allowed); the locked copy on `:4874` (songs pages are the same code).
- A comparison of every pair of songs for doubled text (only pairs with the same first line were compared).
- Text fidelity on screen for more than 14 songs (the parser was run on all 1,566 instead).
- The corpus atlas (row 13.6 says songs have no place there) — not opened.
- Light and sepia by script (only screenshots); tablet interactions.

## (f) Five ideas (also findings A7a-26 … A7a-30)
1. "Śrīla Prabhupāda explains this song": join his purport talks to the songs, both ways (A7a-26).
2. A real sing-along: one stanza in focus, refrain repeated, keys, optional slow scroll (A7a-27).
3. From a verse to the songs that sing it (canon.json is already there) (A7a-28).
4. Find a song by any line; a page per rāga and mood (A7a-29).
5. A checked list of the ācāryas with diacritics, and doubled songs joined (A7a-30).
