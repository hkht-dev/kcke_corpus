# Hand-back — package `songs` (complete, 6 Dec 2026, 07:53 UTC)

Owner of: `src/features/songs/**`, `scripts/build_songs.py`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/songs`.
Ports 5338 / 5339. Second builder of this package: the first was stopped at 05:36 UTC (usage limit) without marking
any finding; its edits were saved in commit 22a5f58. This file is the record of both. Nothing was written to git.

## Result
31 findings of the package, all marked in `docs/audit/fix/status/songs.jsonl`:
**28 fixed**, **1 partly** (A9a-06), **1 needs-owner** (A7a-17), **1 deferred** (A7a-30).
Also marked there, as the highlights builder asked: **A13-19 fixed** (the songs part of highlights' finding).

- Fixed: A7a-01, A7a-02, A7a-03, A7a-04, A7a-05, A7a-07, A7a-08, A7a-09, A7a-10, A7a-11, A7a-12, A7a-13, A7a-18,
  A7a-21, A7a-22, A7a-23, A7a-24, A7a-25, A7a-26, A7a-27, A7a-29, A7a-32, A7a-36, A9d-01, A9d-04, A10b-05, A11-16,
  A12-09.
- Partly: **A9a-06** — the songs part is done; of the six other surfaces asked of their owners, five are answered done
  (talks-ui, shared-text, search, timeplace-days, home-journeys-network); the concept page's quotations
  (`kg-atlas--songs--A9a-06.md`) are not answered yet. Closes when kg-atlas answers.
- Needs-owner: **A7a-17** — whether six pairs of author ids are one person each, and whether names and titles without
  diacritics may be given them (the source writes them so; the site shows data as it is). Details in the record and in
  `docs/audit/fix/requests/upstream--songs--A7a-36.md`.
- Deferred: **A7a-30** — a reviewed authority list of the song authors; the plan is in the record.

**Fidelity check (U16, the fidelity builder's request):** `node scripts/qa/fidelity/songs.mjs` → *PASS — 1,566 song
files, 23,816 texts compared word for word; 0 with a difference*, exit 0 — run last at 07:49 UTC, after every change to
the parser and the stanza drawing (the fix it asked for: a stanza with a word for word, a note or an English but no
lyric shows them, with "The lyric of this stanza is not in the song file"; 10 stanzas, e.g. SONG_OBEISANCE_42 st2).

## State at take-over (05:50 UTC)
- `public/index/songs/**` is byte-identical to what `scripts/build_songs.py` in the tree writes (run into
  `<scratch>/gen/out_now`, compared by sha256: 9 files, 0 differ). Still so: the generator was not changed after that,
  so no real generator run was needed.
- Whole-corpus text check (`<scratch>/check_parse.mjs`, all 1,566 songs, 10,918 stanzas): 0 problems — every lyric
  line, word-for-word part, translation, extended translation and note of `full_chapter_text` is in the output of
  `src/features/songs/parse.ts`, in order, nothing added.
- Unfinished at take-over: `SongPage.tsx` linked to `/songs/ragas/:id` and `/songs/moods/:id`, which had no route;
  `SongsLibrary.tsx`, `SongLists.tsx`, `SongsTeaser.tsx` not touched; no behaviour test; no finding marked.

## Judgement of the half-done change
- Sound and kept: the parser (`parse.ts`), the stanza parts (`stanza.tsx`), the sing-along (`SingAlong.tsx`), the
  rewritten song page, the generator's new files. Checked by program over the whole corpus and in the browser.
- The generator's table of purport talks (`PURPORT_TALKS`, 46 rows song → talk) was checked row by row by program
  (`<scratch>/verify/rows.py`: the talk's transcript holds lines of the song's lyric) and the weak rows by reading the
  transcripts: all 46 right.
- Finished by me: the rāga and mood pages (`/songs/ragas`, `/songs/ragas/:id`, `/songs/moods/:id`), the song page's
  rāga link by the index's spelling; `SongsLibrary.tsx`, `SongLists.tsx`, `SongsTeaser.tsx` rewritten on the shared
  parts; the verse page's and the talk page's links to the songs (`VerseInSongs.tsx`, `TalkSongs.tsx`).

## What was checked, and how
- **By program over all 1,566 song files** (scratch scripts, the page's own `parse.ts` loaded in Node): the text check
  above; the English of every stanza (916 stanzas show a verse translation — BG 574, SB 324, CC 18 — all from P0A verse
  files; 15 songs wholly, 40 in part); the refrain rule (A7a-25); word-for-word splitting (A12-09); first lines (0 bare
  "hari he", "rādhe", "bhāi-re"; A7a-21); "Song_" (123 subtitles, 0 shown with it); the 363 stanzas whose lyric and
  English come from a verse use one and the same link (0 differ); the language guess of A9b-19 (below).
- **In a real browser** (Chromium, production build of the tree in scratch, served on 5338; desktop 1360–1440 px and
  phone 375 px, dark): every finding's own check, written in its record (`docs/audit/fix/status/songs.jsonl`,
  `verified`), e.g. Back keeps the place in the list exactly (8,805 → 8,805 px; phone 10,248 → 10,248), 0 targets under
  44 px and 0 texts under 12 px on the songs pages at 375 px, arrow keys on both switches, colours in three themes.
- **Behaviour test, new:** `scripts/qa/flows/audit-songs.mjs`, 8 flows — `audit-songs-english` (A7a-01: a song wholly
  in Śrīla Prabhupāda's translation, Aditi's Prayers, says so and labels every stanza; a mixed song counts each kind),
  `audit-songs-search-kept` (A7a-03/04), `audit-songs-singalong-keys` (A7a-07/23, desktop only), `audit-songs-copy-link`
  (A7a-23), `audit-songs-verse-links` (A10b-05), `audit-songs-talk-links` (A7a-18/26), `audit-songs-ragas` (A7a-29,
  A7a-13 not-found answers), `audit-songs-names` (A7a-21, A7a-36). Ids from `t.need("song")` and the files on disk.
  Last run 07:47–07:49 on the scratch build of 07:46: desktop 8/8 pass, phone 7/7 pass (the keyboard flow skipped),
  no flaky. (An earlier run was flaky on a machine at load 120: the filtered count was read before the list had
  filtered; the flow now waits for a count other than the whole list's.)
- **Smoke:** `scripts/qa/smoke.mjs --only /songs --mobile`: 18/18 loads pass (the song, songbook, author, rāga and mood
  pages, `/songs/ragas`, `?sing=1`, an unknown song). The rāga and mood pages were already in its route list.
- **Type check:** shared check (`scripts/ops/tsc_status.sh`), whole tree 0 errors, started 07:50:54, after the last
  change.

## Which finding each changed file serves
| File | Findings |
|---|---|
| `scripts/build_songs.py` | A7a-01 (`verse_authority.json`), A10b-05 (`by_verse.json`), A7a-18/A7a-26 (`purports.json`, reviewed table PURPORT_TALKS), A7a-21 (opening call joined to the next line), A7a-32 (first-line shards no longer written), A7a-36 ("Song_" prefix), A7a-29 (rāga ids), A12-09 (d) (lyric reference lines resolved in `canon.json`) |
| `src/features/songs/parse.ts` (new) | A12-09, A7a-25, A7a-01, A7a-02, A7a-36 |
| `src/features/songs/stanza.tsx` (new) | A7a-01, A7a-24, A7a-22, A7a-23 (copy a stanza's link), A9a-06, A12-09, A7a-09, U16 (fidelity), A9b-19 (`lang`) |
| `src/features/songs/SingAlong.tsx` (new) | A7a-23, A7a-27, A7a-08, A9b-19 |
| `src/features/songs/SongPage.tsx` | A7a-01, A7a-02, A7a-07, A7a-08, A7a-09, A7a-10, A7a-11, A7a-12, A7a-13, A7a-18, A7a-26, A7a-36, A9d-01, A9d-04, A11-16, A7a-29 (rāga link), A7a-14 (print credit), A9b-19 |
| `src/features/songs/lib.ts` | A7a-13 (plain words, site name, `authorLabel`), A7a-27 (settings), A7a-29 (routes) |
| `src/features/songs/parts.tsx` | A7a-04, A7a-10, A7a-11, A7a-13, A13-19 (16 px filter field) |
| `src/features/songs/SongsLibrary.tsx` | A7a-03, A7a-05, A7a-09, A7a-10, A7a-11, A7a-12, A7a-13, A7a-29, A13-19, A9d-11 (the author cards' number in ink, R10) |
| `src/features/songs/SongLists.tsx` | A7a-11, A7a-12, A7a-13, A7a-29 (rāga list, rāga page, mood page, their not-found answers) |
| `src/features/songs/SongsTeaser.tsx` | A7a-09, A7a-11, A7a-12, A7a-13 |
| `src/features/songs/routes.tsx` | A7a-29 |
| `src/features/songs/VerseInSongs.tsx` (new) | A10b-05 |
| `src/features/songs/TalkSongs.tsx` (new) | A7a-18, A7a-26 |
| `src/features/songs/lang.ts` (new) | A9b-19 |
| `scripts/qa/flows/audit-songs.mjs` (new) | the behaviour test above |

## Foreign files touched (small exact edits, named in the records' `--files`)
- `src/features/reader/VersePage.tsx` (reader-verse): 2 lines — the import of `VerseInSongs` and
  `{!overlay && <VerseInSongs id={id} className="no-print mx-auto mt-6 max-w-3xl" />}` after the stage 4 card (A10b-05).
- `src/features/lectures/LecturePage.tsx` (talks-ui): 2 lines — the import of `TalkSongs` and `<TalkSongs id={id}
  className="font-sans" />` after the twin note (A7a-18/A7a-26).
- Answers appended to request files addressed to songs (below). No gate file, lovable/**, supabase/**, scripts/release/**,
  scripts/ops/**, generated data or mirror touched.

## Requests written (from songs)
- A9a-06 (reading size on other pages): `talks-ui--songs--A9a-06.md` (done 07:28), `shared-text--songs--A9a-06.md`
  (done 07:40), `search--songs--A9a-06.md` (done 07:33), `timeplace-days--songs--A9a-06.md` (done 07:10),
  `home-journeys-network--songs--A9a-06.md` (done 07:18, and the home hero's 11 px line is 12 px now),
  `kg-atlas--songs--A9a-06.md` (**open**).
- `sem--songs--A9d-01.md` (done 07:38; checked by me: /search, /meaning, /meaning?q= all 1400 px at 1440).
- `shell-features--songs--A9d-04.md` (done 07:41/07:46; checked by me: "Page not found" through PageHeader).
- `upstream--songs--A7a-36.md` — for the source: the 123 "Song_" subtitles, names and titles without diacritics, the
  six possible author doubles (A7a-17).

## Requests answered (to songs) — the answer is at the end of each file
- `songs--fidelity--U16.md` — done; check PASS (above).
- `songs--sem--A9d-09.md` — done (the stanza keeps the reading measure: 656 px, 53 characters a line at 768 px).
- `songs--talks-text--A9b-19.md` — **done**: `lang` on the lyric, guessed from the words (`src/features/songs/lang.ts`):
  920 songs `bn-Latn`, 617 `sa-Latn`, 9 `hi-Latn`, 20 without a lyric of their own; on the page and in the sing-along;
  "(Refrain)" and reference lines `lang="en"`. Seen: Gurudeva Kṛpā-bindu Diyā `bn-Latn`, Aditi's Prayers `sa-Latn`,
  "Kṛṣṇa jinakā nāma hai" `hi-Latn`. A9b-19 closes when search has done its part too.
- `songs--design-css--A7a-14.md` — **done**: a `.print-credit` line (title, lyric's author, whose English, "© The
  Bhaktivedanta Book Trust International, Inc." only for the translations of linked verses, the source page); "View
  source JSON" `no-print`. Checked with print emulated: `main::after` none, the credit printed, controls not.
  **Coordinator: design-css's A7a-14 (partly) can be closed** — design-css asked that it be said here.
- `songs--highlights--A13-19.md` — **done** (marked A13-19 fixed in my record, as asked): the songs' search and filter
  fields 16 px on phones; the other sizes named were already 44 px.
- `songs--design-ui--A9b-31.md` — **not done**: the sing-along keeps its own history step (`?sing=1`, A7a-07), and
  `useModal` → `useBackCloses` would add a second one on phones. Asked for: an option `useModal(…, { back: false })`
  in `src/components/ui.tsx` (design-ui's file); then the sing-along moves onto the hook in one change (it gains `inert`
  on the page behind; it already has focus in, Tab kept inside, Esc, no scroll behind, focus back).
- `songs--design-ui--A9d-11.md` — **done in part**: the numbers of the songbook and author cards are ink (R10; the
  author cards' were in the songs colour), checked 26/26 and 94/94; "Previous / Next" on the song page was already
  `.label` (A9d-06). Not moved onto `<Stat>`: they are title-led navigation cards (`.h-card` title, A7a-12), not stat
  tiles; design-ui may still ask for it in the file.
- `songs--shared-build--A7a-16.md` — **deferred**: "the same text also stands as …" needs a new generator output and a
  real generator run under the data lock, and a decision on the rule (the request's criteria and its list of pairs
  disagree). Plan written in the file.

## Not fixed, and why
- A9a-06 partly (kg-atlas' concept page), A7a-17 needs-owner, A7a-30 deferred, A9b-31 waiting on design-ui, A7a-16
  deferred — as above.
- Small, seen on the way (not a finding): 9 songs whose lyric is a verse take their first line from the verse file,
  and it is a speaker line ("śrī-aditir uvāca", "arjuna uvāca"); the rule that joins an opening call to the next line
  (A7a-21) does not run on that path. Each is different, so the list still tells them apart. Fix in
  `scripts/build_songs.py` (`verse_first_line`): join the next line as `first_lyric_line` does; needs a generator run.

## Not checked
- Light and sepia themes by eye (colour counts were measured in all three, A7a-11); Safari and Firefox; a real phone.
- The sing-along's steady scroll on a slow phone; the wake lock on a real device.
- Screen readers with the new `lang` (the attribute was read from the page, not listened to).
- The error screen (`RouteError`) of A9d-04, which shell-features checked.

## Notes for the coordinator (files only the coordinator edits)
- `docs/FEATURE_TRACKER.md` 13.1: the song index is **9 files** now (was 27: the 21 first-line shards are no longer
  written, A7a-32; three new: `verse_authority.json`, `purports.json`, `by_verse.json`).
- 13.2: rāga list and pages and mood pages are built (86 rāgas, 8 moods); behaviour test `audit-songs-ragas`.
- 13.3: the sing-along has a current stanza, keys, a steady scroll, refrain and English on request; stanza links copy;
  verse page and talk page link to the songs; behaviour tests `audit-songs-*`.
- 13.4: the text "Every translation, all 1,566, carries … S5" is no longer the whole truth on the page: **916 stanzas
  show Śrīla Prabhupāda's translation of the linked verse** (15 songs wholly, 40 in part), labelled so per stanza; the
  song file's own English keeps S5 "translator unnamed, reference only". Open decision 6 still stands for the latter.
- 11.1 (if it repeats the S5 sentence) the same.
- 13.6: songs are now connected to verses (A10b-05) and to talks (A7a-18/A7a-26).

## Next to build
1. A9b-31: once `useModal` can leave the history to the caller, move the sing-along onto it.
2. A7a-16: `same_text.json` from the generator and the note on the song page (plan in the request file).
3. The speaker-line first lines of 9 verse songs (above).
4. A7a-30: the reviewed authority list of song authors (plan in the record); then A7a-17 by the owner's decision.

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026)
- **A9a-06 → fixed.** kg-atlas answered the last surface (quoted words of the source on concept pages, `SourceWords`,
  `calc(1rem * var(--reading-scale, 1))`). Re-measured on a scratch build of the tree with the live digest, the
  request's method: Concept_DevotionalService 1,448 of 10,408 characters follow the reading size at 1440 px (13.9 %),
  1,448 of 10,021 at 375 px — the quotations; labels and AI-extracted summaries keep their size, as asked. Closing line
  added to `kg-atlas--songs--A9a-06.md`. No code change of mine in this pass.
