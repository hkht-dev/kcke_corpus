# Hand-back — package `songs` (running record, kept current while the work goes on)

Owner of: `src/features/songs/**`, `scripts/build_songs.py`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/songs`.
Ports 5338 / 5339. Second builder of this package: the first was stopped at 05:36 UTC (usage limit) without marking
any finding; its edits were saved in commit 22a5f58. This file is the record of both.

## State at take-over (05:50 UTC)
- `public/index/songs/**` is byte-identical to what `scripts/build_songs.py` in the tree writes (run into
  `<scratch>/gen/out_now`, compared by sha256: 9 files, 0 differ).
- Whole-corpus text check (`<scratch>/check_parse.mjs`, all 1,566 songs, 10,918 stanzas): 0 problems — every lyric
  line, word-for-word part, translation, extended translation and note of `full_chapter_text` is in the output of
  `src/features/songs/parse.ts`, in order, nothing added; the word sequence equals the parser before the build.
- Tree type-checks (shared check 05:50:42, 0 errors).
- Unfinished at take-over: `SongPage.tsx` links to `/songs/ragas/:id` and `/songs/moods/:id`, which have no route;
  `SongsLibrary.tsx`, `SongLists.tsx`, `SongsTeaser.tsx` not yet touched; no behaviour test; no finding marked.

## Judgement of the half-done change
- Sound and kept: the parser (`parse.ts`), the stanza parts (`stanza.tsx`), the sing-along (`SingAlong.tsx`), the
  rewritten song page, the generator's new files. Checked by program over the whole corpus and in the browser (below),
  not only by the type check.
- The generator's table of purport talks (`PURPORT_TALKS`, 46 rows song → talk) was checked row by row by program
  (`<scratch>/verify/rows.py`: the talk's transcript holds lines of the song's lyric) and the weak rows by reading the
  transcripts: all 46 correct.
- Finished by me: the rāga and mood links had no pages → built `/songs/ragas`, `/songs/ragas/:id`, `/songs/moods/:id`
  (`SongLists.tsx`, `routes.tsx`); the song page's rāga link now uses the index's spelling (379 songs have their rāga
  only in the subtitle, 17 spell it otherwise in the file field), so every rāga link finds its page.
- Rewritten by me: `SongsLibrary.tsx`, `SongLists.tsx`, `SongsTeaser.tsx` (shared `PageHeader`, `Segmented`, label
  classes, the songs colour, names without "…", the search in the address); `parts.tsx` lost its own `Crumbs` and
  `Segmented`; `authorLabel` moved to `lib.ts` so the home teaser does not pull in the list virtualiser.

## Which finding each changed file serves
| File | Findings |
|---|---|
| `scripts/build_songs.py` | A7a-01 (`verse_authority.json`), A10b-05 (`by_verse.json`), A7a-18/A7a-26 (`purports.json`, reviewed table PURPORT_TALKS), A7a-21 (opening call joined to the next line), A7a-32 (first-line shards no longer written), A7a-36 ("Song_" prefix), A7a-29 (rāga ids), A12-09 (d) (lyric reference lines resolved in `canon.json`) |
| `src/features/songs/parse.ts` (new) | A12-09, A7a-25, A7a-01, A7a-02, A7a-36 |
| `src/features/songs/stanza.tsx` (new) | A7a-01, A7a-24, A7a-22, A7a-23 (copy a stanza's link), A9a-06, A12-09, A7a-09 |
| `src/features/songs/SingAlong.tsx` (new) | A7a-23, A7a-27, A7a-08 |
| `src/features/songs/SongPage.tsx` | A7a-01, A7a-02, A7a-07, A7a-08, A7a-09, A7a-10, A7a-11, A7a-12, A7a-13, A7a-18, A7a-26, A7a-36, A9d-01, A9d-04, A11-16, A7a-29 (rāga link) |
| `src/features/songs/lib.ts` | A7a-13 (plain words, site name, `authorLabel`), A7a-27 (settings), A7a-29 (routes) |
| `src/features/songs/parts.tsx` | A7a-04, A7a-10, A7a-11, A7a-13 |
| `src/features/songs/SongsLibrary.tsx` | A7a-03, A7a-05, A7a-09, A7a-10, A7a-11, A7a-12, A7a-13, A7a-29 |
| `src/features/songs/SongLists.tsx` | A7a-11, A7a-12, A7a-13, A7a-29 (rāga list, rāga page, mood page) |
| `src/features/songs/SongsTeaser.tsx` | A7a-09, A7a-11, A7a-12, A7a-13 |
| `src/features/songs/routes.tsx` | A7a-29 |

## Done (marked)
- A7a-01 fixed, A7a-02 fixed, A12-09 fixed, A7a-25 fixed.

## In progress
- Browser checks of the library and list pages (A7a-03, 04, 05, 09, 10, 11, 12, 13), then the song page and the
  sing-along (A7a-07, 08, 22, 23, 24, 27, A11-16, A9d-01, A9d-04, A9a-06).

## Left
- The rest of the 31 findings; the parts outside this package (A10b-05 verse page, A7a-18/26 talk page, A9a-06 other
  pages, A9d-01 /meaning, A9d-04 not-found / error screen); behaviour test; smoke routes.
