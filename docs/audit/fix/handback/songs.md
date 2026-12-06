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

## Which finding each changed file serves
| File | Findings |
|---|---|
| `scripts/build_songs.py` | A7a-01 (`verse_authority.json`), A10b-05 (`by_verse.json`), A7a-18/A7a-26 (`purports.json`, reviewed table PURPORT_TALKS), A7a-21 (opening call joined to the next line), A7a-32 (first-line shards no longer written), A7a-36 ("Song_" prefix), A7a-29 (rāga ids), A12-09 (d) (lyric reference lines resolved in `canon.json`) |
| `src/features/songs/parse.ts` (new) | A12-09, A7a-25, A7a-01, A7a-02, A7a-36 |
| `src/features/songs/stanza.tsx` (new) | A7a-01, A7a-24, A7a-22, A7a-23 (copy a stanza's link), A9a-06, A12-09, A7a-09 |
| `src/features/songs/SingAlong.tsx` (new) | A7a-23, A7a-27, A7a-08 |
| `src/features/songs/SongPage.tsx` | A7a-01, A7a-02, A7a-07, A7a-08, A7a-09, A7a-10, A7a-11, A7a-12, A7a-13, A7a-18, A7a-26, A7a-36, A9d-01, A9d-04, A11-16 |
| `src/features/songs/lib.ts` | A7a-13 (plain words, site name), A7a-27 (settings), A7a-29 (routes) |
| `src/features/songs/parts.tsx` | A7a-04, A7a-11, A7a-13 |

## Done (marked)
(none yet)

## In progress
- Judging the half-done change (rāga/mood links without pages).

## Left
- All 31 findings to be marked.
