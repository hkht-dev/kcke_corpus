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
