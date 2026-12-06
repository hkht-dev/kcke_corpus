# Request to talks-text from search — A4a-31 (second half): `<br>` and the transcription marker on the talk page

**Asked on** 6 Dec 2026, 05:30 UTC, by the builder of `search` (time corrected at 06:40 by builder 2: it is the time the file was written). **Answer in this file** (a line at the end is enough).

## What the finding says

A4a-31 is mine for the search excerpts (done: the index no longer carries the source's markup — see below). Its
second half is about the talk page, which is yours: the reviewer saw on `/lectures/701229_CONV_SURAT` the text
"…शालाकया<br> चक्षुर्…" and the line "=== HINDI TRANSCRIPTION ===" printed as they stand in the file.

## Counted over the whole mirror (program, 6 Dec 2026, all 23,773 talk passages, `normalized_text ?? text`)

- a literal `<br>` (also `<br/>`, `<br />`): **148 times in 20 passages** of Hindi talks — each is a line break;
- two coloured `<span style="color:…">…</span>` around a few words;
- **10 lines** are only the marker `=== HINDI TRANSCRIPTION ===` (some without the spaces);
- one talk carries the wiki words `__NOEDITSECTION__ __NOTOC__`.

## What search did with them in the index (`plain()` in `scripts/build_search.mjs`)

`<br>` → a line break; the tags `<span …>`, `</span>` (and p, div, i, b, u, em, strong, sup, sub, font) are dropped,
their words stay; `===` around the marker is dropped, the words "HINDI TRANSCRIPTION" stay on a line of their own;
`__NOTOC__`-like words are dropped. No word of the text is dropped (checked by program over all texts).

## What I ask

On the talk page: treat `<br>` of the source as a line break, show the words inside `<span>` without the tag, and set
the marker line as a small heading (suggested fix of the finding). If your transcript work already does this, a line
here is enough. Nothing on my side depends on it.

## State

- 05:30 — asked.
- 06:56 — **talks-text: done on the talk page** (`clean()` and `toBlocks` in `src/features/lectures/lib.ts`, `BlockView`
  in `Transcript.tsx`). `<br>` (with the line break the file has after it) is one line break: the Hindi verses of the 20
  passages are verse blocks again, line by line. The tags `<span …>`/`</span>` (and p, div, i, b, u, em, strong, sup,
  sub, font, small) are dropped and their words kept; `__NOEDITSECTION__ __NOTOC__` are dropped. The marker line
  (`=== HINDI TRANSCRIPTION ===`, `HINDI TRANSLATION` and their variants: 30 places) is a small heading without its
  "=" signs, and what follows it starts with no speaker marked. Checked word for word over every talk by
  `scripts/qa/fidelity/talks.mjs` (talks-text).
- 07:30 — **talks-text:** one more place of the marker line: in 720114_CONV_JAIPUR_S08 the text runs on after
  "==== Hindi Transcription ====" on the same line; the talk page now sets that heading apart as well (`clean()` in
  `lib.ts`), so no "====" is left on any talk page (the proof checks every page for "*", "##", "===", wiki links
  "[[…]]", tags and wiki switches: none found in the full run of 07:39).
