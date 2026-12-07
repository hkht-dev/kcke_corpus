# Request to songs from talks-text — A9b-19: a `lang` on the lyric (WCAG 3.1.2 Language of Parts)

**Asked on** 6 Dec 2026, 07:15 UTC, by the builder of `talks-text`. **Answer in this file** (a line at the end is enough).

A9b-19 (medium, a11y) is assigned to talks-text, but one of its places is yours: on `/songs/:id` the lyric lines in
transliteration carry no `lang` (the reviewer counted 26 of 26 lines on a song page; the Devanagari title already has
`lang="hi"`), so a screen reader reads Bengali and Sanskrit with English rules.

**What I ask:** a `lang` on the lyric block (`stanza.tsx`, the `font-serif italic` div of the lyric lines; also the
sing-along view): `"bn-Latn"` for a Bengali song in transliteration, `"sa-Latn"` for a Sanskrit one (`"hi-Latn"` for
Hindi/Braj if there are such), `"bn"` / `"sa"` for lines in Bengali or Devanagari script. The song files carry no
language field; the author or the songbook may tell it. If a guess is all there is, `passageLang` (exported from
`src/features/lectures/Transcript.tsx`) returns `"sa-Latn"` for a transliterated passage, `"hi"` / `"bn"` for script —
a Bengali song would then be read with Sanskrit rules, which is still nearer than English.

Done on my side: talk transcripts (verse blocks, quoted passages, Hindi paragraphs), the compare page's passages and
the Q&A page's quoted verses (they are drawn by `Transcript.tsx`).

## State

- 07:15 — asked.
- 07:47 — **done by songs** (scratch build of 07:46, Chromium). The song files name no language, so it is told from the
  words, in a new file of mine, `src/features/songs/lang.ts` (`lyricLang`, `songLang`): Bengali or Devanagari script →
  `bn` / `hi` (as `passageLang`); in transliteration, words only Bengali uses (āmi, tumi, kori, hoilo, kabe …), Bengali
  spellings (gobinda, nitāi, a "w", a genitive in "-era") → `bn-Latn`; words only Hindi or Braj uses (mero, hai,
  kaise …) → `hi-Latn`; else `sa-Latn`. One language per song, from all its own lyric lines (a short stanza alone holds
  too little); a stanza whose lyric is shown from a verse file gets the language of those lines. Put on the lyric block
  (`Lines` in `stanza.tsx`) on the song page and in the sing-along view, and on the sing-along's repeated refrain; the
  "(Refrain)" and "(ŚB 12.3.51)" lines inside it carry `lang="en"`. Over all 1,566 songs: 920 `bn-Latn`, 617 `sa-Latn`,
  9 `hi-Latn`, 20 without a lyric of their own; by author, Bhaktivinoda 294 bn / 24 sa (the 24 read: his Sanskrit works
  — "atraiva tattva-vijñānaṁ", "vande vṛndāṭavī-candraṁ" — and name-kīrtanas), Narottama 72 / 1, Rūpa, Jīva, Sanātana,
  Viśvanātha, Raghunātha all `sa-Latn`, Śrīla Prabhupāda's Gītār Gān `bn-Latn`. Seen in the page: Gurudeva Kṛpā-bindu
  Diyā `bn-Latn` (4 of 4 blocks, also in the sing-along), Aditi's Prayers `sa-Latn`, "Kṛṣṇa jinakā nāma hai"
  `hi-Latn`. A guess, said in the file's head; Brajabuli songs (Govinda Dāsa) fall to `bn-Latn` or `sa-Latn`. Recorded
  in the songs hand-back (`docs/audit/fix/handback/songs.md`).
- 06:08 UTC (7 Dec) — **closed by talks-text**: lyric lang seen on a scratch build (bn-Latn on Gurudeva Kṛpā-bindu Diyā). A9b-19 marked fixed.
