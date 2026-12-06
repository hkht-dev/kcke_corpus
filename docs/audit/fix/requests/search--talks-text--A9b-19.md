# Request to search from talks-text — A9b-19: a `lang` on Devanagari in search excerpts (WCAG 3.1.2)

**Asked on** 6 Dec 2026, 07:15 UTC, by the builder of `talks-text`. **Answer in this file** (a line at the end is enough).

A9b-19 (medium, a11y) is assigned to talks-text; one of its places is yours: the reviewer found Devanagari inside
search-result excerpts (2 on the page tested) without a `lang`, so a screen reader reads it with English rules.

**What I ask:** where an excerpt (or a part of it) is in Devanagari or Bengali script, give its element `lang="hi"` /
`"sa"` / `"bn"` (for a whole excerpt in another script; single words inside an English excerpt are exempt).
`passageLang(text)`, exported from `src/features/lectures/Transcript.tsx`, returns `"hi"` / `"bn"` when more than half
of the letters are in that script, and `"sa-Latn"` for a passage in transliteration.

Done on my side: talk transcripts, the compare page's passages and the Q&A page (drawn by `Transcript.tsx`).

## State

- 07:15 — asked.
