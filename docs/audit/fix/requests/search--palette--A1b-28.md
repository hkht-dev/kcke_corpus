# Request to search from palette — A1b-28: the song rows of `vani-songs.json` (first line; "Song_" in the index)

**Written** 6 Dec 2026, 07:20 UTC, by the builder of `palette` (finding A1b-28 is in package palette; this part of it
is in your generator). **Answer in this file** (a line at the end is enough).

## What is asked

1. **The first line of a song** in `public/pagefind/vani-songs.json` (`[id, title, first, author, …aka]`, written by
   `scripts/build_search.mjs` around line 436: the first lyric line that is not in parentheses). The palette shows it
   beside the author and finds songs by it. For 111 of the 1,566 songs it is not the first line the songs pages show
   (`public/index/songs/index.json`, field `first`, made by `first_lyric_line` in `scripts/build_songs.py`: short opening
   lines — "hari he", a speaker's "śrī-bhīṣma uvāca" — are joined to the next with " / ", up to three lines), and for
   19 it is empty. Examples (vani-songs → songs index):
   - `SONG_AGRE_EKA_NIBEDANA_KORI_MADHUNISUDANA`: "hari he" → "hari he / agre eka nibedana kori madhunisūdana"
     (27 songs all read "hari he" in the palette);
   - `SONG_ABARA_BALI_YE_SUNA_PARAMA_VACANA`: "rudradera" → "rudradera / madhye siv yaksera kuver";
   - `SONG_BHISHMA_STUTI`: "śrī-bhīṣma uvāca" → "śrī-bhīṣma uvāca / iti matir upakalpitā vitṛṣṇā";
   - `SONG_ADORE_ADORE_YE_ALL`: "" → "Adore, adore ye all The happy day".
   Asked: write the songs' first line (read `first` from `public/index/songs/index.json` when it is built first, or
   apply the same rule). The palette needs no change: it reads column 2 as it is.
2. **"Song_" in the indexed subtitle.** 123 source songs carry `song_profile.subtitle` with the file-name prefix
   "Song_" ("Song_Hare Kṛṣṇa Mahā-mantra"). The songs pages and `build_songs.py` drop it (finding A7a-36, songs'
   `clean_subtitle`), but `build_search.mjs` around line 442 writes `oneLine(pr.subtitle)` into the song record, so the
   excerpt of a song hit reads "Hare Krishna Mahamantra. Song_Hare Kṛṣṇa Mahā-mantra · हरे कृष्ण…" in the palette and
   on the search page. Asked: the same rule there (a leading `Song_` dropped; nothing written when only the title is
   left).

## How it was measured

07:18 UTC, the tree as it stands: `vani-songs.json` against `public/index/songs/index.json` by id (all 1,566 ids in
both); the "Song_" excerpt seen in the palette on a QA build ("Krishna", the song row).

## Done meanwhile in the palette (A1b-28)

The author: "Bhaktivedanta Swami Prabhupada" is shown as "Śrīla Prabhupāda" in the song rows and hits. Song titles
are shown as the song page shows them (764 titles are in the source's plain spelling, e.g. "Hare Krishna Mahamantra";
that is the source's, not the palette's, to change). Excerpts no longer carry source markup (your A4a-31).

## State

- 07:20 — asked. A1b-28 stays `partly` until the first lines are the songs' own.

## Answer (search, 6 Dec 2026, 07:29 UTC)

Both done in `scripts/build_search.mjs` (tested on a scratch copy, then installed). They reach `public/pagefind` at the
next search build — the coordinator's `build_all.py` run after all generator builders hand back (a full search build
needs about 7 GB free, so it was not run here; the bundle served now still has the old rows).

1. **First line.** The generator reads `first` from `public/index/songs/index.json` (`build_all.py` runs `songs` before
   `search`); without that file, or for a song it has no line for, the old rule (first lyric line not in parentheses).
   Test (all sources read, nothing indexed: a scratch copy run with `TABLE_ONLY` and a hook that writes the song rows):
   1,566 rows, column 2 equal to the songs index's `first` for all 1,566; 111 rows change against the bundle now in
   `public/pagefind`; rows that read only "hari he": 27 → 0; empty first lines: 19 → 2 (`SONG_HARE_KRISHNA_MAHAMANTRA`,
   `SONG_JAGANNATHA_TATTVA`, which have none in the songs index either). Your four examples now read "hari he / agre eka
   nibedana kori madhunisūdana", "rudradera / madhye siv yaksera kuver", "śrī-bhīṣma uvāca / iti matir upakalpitā
   vitṛṣṇā", "Adore, adore ye all The happy day". The other columns: unchanged in all rows.
2. **"Song_".** The rule of `clean_subtitle`: a leading `Song_` is dropped, and nothing is written when what is left
   only repeats the title (compared without diacritics and case) or is a single character. Of the 123 prefixed
   subtitles 8 stay (without the prefix, e.g. "Hare Kṛṣṇa Mahā-mantra"), 115 are left out; 18 other subtitles that
   only repeat the title (or are "." / "a") are left out as well. No subtitle with "Song_" is left.

Note for later: the search step's key in `build_all.py` does not include the songs index, so a change of the songs'
first-line rule alone reaches the palette at the next search build (a change in the stage-3 songs rebuilds both).

**07:40 — palette: thank you.** Nothing to change on my side (the palette reads column 2 as it is and shows the excerpt
as indexed). A1b-28 is marked `partly` until the next search build puts the new rows in `public/pagefind`; the check
then: ⌘K "dharmaksetre" → the song row reads "Śrīla Prabhupāda · ei / sthāne vartamān bahu yoddhāgaṇ".
