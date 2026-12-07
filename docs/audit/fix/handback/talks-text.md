# Hand-back — talks-text (talk transcripts shown whole and under the right speaker)

Second builder of this package (the first was stopped at 05:36 UTC by a usage limit; its work is in commit 22a5f58,
judged sound and finished here). Final state, 6 Dec 2026, 07:50 UTC.

## Findings

| ID | Status | What was done | Proof |
|---|---|---|---|
| A12-01 (critical) | fixed | The page is built from `segments[].text` (`parseTalk`, lib.ts); `speaker_turns` is not read. Words without a speaker mark are shown, not dropped (also on the compare page). Source mark-up that broke the text is cleaned. | `scripts/qa/fidelity/talks.mjs`: 13,212,027 words of 3,854 talks, 0 missing, 0 added, 0 moved; browser: 710923_RC1_NAIROBI S01 whole |
| A12-05 (critical) | fixed | Who speaks comes from the transcript's own marks: a mark holds until the next (also across parts); crowd marks hold for their paragraph; reading words and sentence openings are never speakers; the Hindi rendering's heading starts anew; 5 places read by hand (`REVIEWED_MARKS`). Rail figure "Śrīla Prabhupāda speaks N %" = his share of all words, plus the share without a mark. | proof: 0 words of another speaker under him, 0 under a name that is not a person's, 0 names that differ from the mark; 8 reviewed exceptions; browser: 690505_CONV_BOSTON S03 under Puruṣottama, 730222_SB_6_1_15_AUCKLAND all his; index-b: all 15,661 Q&A rows stand on the page as in the index |
| A12-08 | fixed | Brackets kept on notes, reference chips, translation blocks; a short bracketed translation is a translation, not a faint note; overlapping windows (5 talks) printed once. | proof counts every "[" "]": 0 missing/added; 3,266 repeated words printed once |
| A9b-19 | partly | `lang` on verse blocks, transliterated passages, Hindi/Bengali paragraphs of talks; compare page and Q&A page (drawn by `Transcript.tsx`). Left: song lyrics, search snippets (requests below). | browser: lang on 660808 verse blocks, Hindi verses of 701229_CONV_SURAT |
| A2a-20 | fixed | Each reference in a bracket links; references in notes link; references whose emphasis ends after the number link; "[SB. n.n.n]" links. 6 source references cannot link (listed for upstream). | all talks drawn: 45,482 linked, 0 unlinked by the shared pattern (before 38 in 34 talks); browser: drawer opens from a note, Esc closes |
| A12-17 | fixed | No inferred speaker is shown at all; unmarked words without a name, with "Speaker not marked in the transcript" in a dialogue; a part without a mark continues the speaker marked before. | proof: 92,173 unmarked words, none under a name; browser: 700720_CONV_LOS_ANGELES |

Counts: 5 fixed, 1 partly.

## The proof — `scripts/qa/fidelity/talks.mjs`

Bundles the app's own `parseTalk`/`voicesOf` (lib.ts) and `SegmentView` (Transcript.tsx) with rolldown, draws every
talk with react-dom/server and compares the page word by word (and bracket by bracket) with `segments[].text`; reads
the speaker marks by an independent rule; checks names shown against marks and the page text for source mark-up
(A12-15: "*", "##", "===", wiki links, tags, wiki switches). Accepted differences are inside the script (`REVIEWED`,
8 entries with exact word counts; a changed count or a stale entry fails). No arguments, root from its own place,
`FIDELITY_OUT`, exit 0/1/2, last line the summary — release-ops' stage "fidelity" picks it up. Last full run (07:39):
`PASS — 3,854 talks, 13,212,027 words …; 0 with a difference …; 8 reviewed exceptions (A12-05)`, 58 s of processor
time, 5–10 min of waiting at a load of 70–100. Single talks: `node scripts/qa/fidelity/talks.mjs --only=ID --verbose`.

## Changes after the 06:59 save (all checked by a full proof run and a browser run)

- `clean()`: the "==== Hindi Transcription ====" heading is set apart when text runs on after it (720114_CONV_JAIPUR).
- `Transcript.tsx`: references in notes link (`NoteText`); starred titles repaired so they link (`unstarTitles`);
  "SB." read in brackets (`CITE_T`); the segment copy button prints as the plain number (talks-ui's request A12-13).
- Type check (shared, 07:29:48) clean for `src/features/lectures` and `Compare`.

## Requests answered

- `talks-text--search--A4a-31.md` — done (06:56, 07:30).
- `talks-text--index-b--speaker-marks.md` — damaged mark taken over; four `clean()` rules listed for the index's
  `_MARK_REPAIR` (06:56, 07:30). index-b takes them at its next index run.
- `talks-text--release-ops--A12-14.md` — answered 07:41.
- `talks-text--talks-ui--A12-13.md` — done 07:32.

## Requests written (open)

- `release-ops--talks-text--A12-01.md` — run the proof at every release; confirm after a rehearsal.
- `shared-build--talks-text--A12-05.md` — the talk embed still prints `speaker_turns` names (inferred speakers).
- `timeplace-days--talks-text--A12-05.md` — the day page's talk snippet trusts `is_authoritative_teaching`.
- `songs--talks-text--A9b-19.md`, `search--talks-text--A9b-19.md` — `lang` on lyrics and Devanagari snippets.
- `upstream--talks-text--A12-01.md` — the transcripts' faults for `docs/UPSTREAM_REPORT.md`.

## Foreign files touched (small Edits)

- `src/features/reader/Compare.tsx` (reader-verse): `voiceOfTurn` / `showsName` (no turn dropped).
- `src/features/lectures/LecturePage.tsx` (talks-ui): `wordShares` for the rail figure and its bar.

## For the coordinator

- Keep `scripts/qa/fidelity/talks.mjs` in the release (saved in 875b42b); release-ops confirms it after a rehearsal.
- Follow up the open requests above — timeplace-days had already handed back when its request was written (07:29).
- Whoever changes `parseTalk`/`clean()` runs the proof and adds a line to `talks-text--index-b--speaker-marks.md`.
- A9b-19 closes when songs and search answer.

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026)
- **A9b-19 → fixed.** Both places left were answered by their owners (songs: `lyricLang`/`songLang`; search:
  `withLang`/`LangRuns`/`translitLang`). Re-checked on a scratch build of 06:02 UTC at 1440 and 375 px: the song
  page's lyric blocks carry `bn-Latn`; `/search?q="hindi transcription"` — 1,088 Devanagari/Bengali letters in main,
  0 outside an element with its lang after one exact Edit in search's `SearchPage.tsx` (the page lede's "देवनागरी"
  in `<span lang="hi">`; 8 letters before). Closing lines added to both request files.
