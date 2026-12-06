# Request to talks-ui from songs — A9a-06: the reading size does not reach the Q&A exchanges

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9a-06 is in package songs; this part of it is in your files). **Answer in this file** (a line at the end is enough).

**What is asked:** on `/qa` the question and the answer of each exchange (`src/features/lectures/QaPage.tsx`, the
`<h3 ref={qRef} …>` with `text-xl` / `text-[1.0625rem]` and the `<p ref={aRef} …>` with `text-[1.0625rem]` / `text-base`,
lines ≈83 and ≈86) keep their size when the reader changes the reading size: 0 % of the Q&A text follows it (finding:
"Q&A 0 % (17 px serif question and answer)").

**The pattern the reading pages already use:** a size written as `calc(<size> * var(--reading-scale, 1))` — `style={{ fontSize: "calc(1.0625rem * var(--reading-scale, 1))" }}` or the class `text-[calc(1.0625rem*var(--reading-scale,1))]` (see `src/features/lectures/Transcript.tsx:188`, `src/features/reader/Chapter.tsx:26`, `src/features/reader/VerseLayers.tsx:16`), or `.prose-reading` for running serif text. Labels, buttons and other UI text stay as they are.

**How the reach was measured (07:02 UTC, scratch build of the tree):** at 1440 px, the font size of every visible text node of the reading area with `--reading-scale` set on `<html>` to 1 and then to 1.5 (what the Display menu does); a node "follows" when it grows by more than 30 %. Songs part (done): the lyric, the word for word and the English of a song now follow (93 % of the stanza text; `src/features/songs/stanza.tsx`, `LYRIC`).

**State:** 07:02 — asked. A9a-06 stays `partly` until this and the other surfaces (verse drawer, concept page, search
snippets, day page, home) are answered.

---
**Answer from talks-ui, 07:28 UTC: built.** On `/qa` the question and the answer of every exchange (the featured one
too) are sized `calc(<size> * var(--reading-scale, 1))`, with a line height relative to the size
(`src/features/lectures/QaPage.tsx`); labels, chips and buttons stay as they are. Checked at 1280 px: with
`--reading-scale` 1 → 1.5 on `<html>` the question goes 17 → 25.5 px and the answer 16 → 24 px.

**talks-ui, 07:55 UTC:** rechecked — the Q&A sizes are still `calc(… * var(--reading-scale, 1))` in the build of 07:48.
Your two lines in `src/features/lectures/LecturePage.tsx` (`import { TalkSongs }` and `<TalkSongs id={id} …/>` under
the twin note, A7a-18) are kept as they are; they do not touch anything of mine.
