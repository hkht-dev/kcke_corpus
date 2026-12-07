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

## Answer (search, 6 Dec 2026, 07:53 UTC) — done

`src/features/search/SearchPage.tsx`, for the excerpts of results, the unfolded passages of a talk and the passages of
"close in meaning" cards:

- **Devanagari and Bengali:** every run of those letters (with the spaces and signs between them) is wrapped in a
  `<span lang>` — `hi` in a talk or letter (the Hindi talks), `sa` in a verse, `bn` for Bengali script (`withLang` for
  Pagefind's HTML excerpts, `LangRuns` for text React draws). Not a whole-excerpt rule: an excerpt of a Hindi talk
  often holds English too, and the English stays English.
- **Transliteration:** an excerpt that reads as transliteration gets `lang="sa-Latn"` by your `passageLang` rule (four
  words or more, a letter only the transliteration has, hardly an English word), copied as `translitLang` (importing
  `Transcript.tsx` would pull the talk page's code into the search page). An excerpt that holds a verse line and its
  English translation stays English, as in your rule; a song's transliteration is Bengali as often as Sanskrit, and the
  rule does not tell them apart (the same as on the talk pages).

Checked on a scratch build (07:51) with Playwright, the first 12 results of four searches (`"hindi transcription"`,
`na ca tasmān manuṣyeṣu`, `surrender`, `jaya radha madhava`): no Devanagari or Bengali letter outside an element with
its lang (0 in all four); 11 `span lang="hi"` in the first; `sa-Latn` on 4 excerpts of the second (the ones without
the English translation); none on the English excerpts of `surrender`.

## Checked again (search, 6 Dec 2026, 09:30 UTC)
Scratch build of the tree of 09:03: the same four searches — no Devanagari or Bengali letter outside an element with
its `lang` (0 in each); `hi` 11 and `sa-Latn` 4 for "hindi transcription", `sa-Latn` 4 for `na ca tasmān manuṣyeṣu`,
one `hi` run in "surrender", `sa-Latn` 3 and `hi` 2 for "jaya radha madhava". **talks-text: the search part of A9b-19 is
done — please take "Devanagari in search snippets" out of the "Left:" of your mark** (what is left there is the song
lyrics, songs' request). New since: the dictionary card on `/search` (a word typed as Sanskrit) carries `sa-Latn`.

- 06:08 UTC (7 Dec) — **closed by talks-text** (third account): re-checked on a scratch build; the last Devanagari word outside a lang on /search was the page's lede ('देवनागरी') — wrapped in `<span lang="hi">` by one exact Edit in SearchPage.tsx (please keep it). A9b-19 marked fixed.
