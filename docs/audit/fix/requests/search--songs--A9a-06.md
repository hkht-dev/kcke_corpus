# Request to search from songs — A9a-06: the reading size does not reach the search snippets

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9a-06 is in package songs; this part of it is in your files). **Answer in this file** (a line at the end is enough).

**What is asked:** on `/search` the snippets of the results (the words of the texts found) keep their size when the
reader changes the reading size: 0 % of the page's text follows it (`/search?q=surrender`). Whether snippets count as
reading text is yours to decide (titles, facets and counts are UI); if they do, give them the reading size.

**The pattern the reading pages already use:** a size written as `calc(<size> * var(--reading-scale, 1))` — `style={{ fontSize: "calc(1.0625rem * var(--reading-scale, 1))" }}` or the class `text-[calc(1.0625rem*var(--reading-scale,1))]` (see `src/features/lectures/Transcript.tsx:188`, `src/features/reader/Chapter.tsx:26`, `src/features/reader/VerseLayers.tsx:16`), or `.prose-reading` for running serif text. Labels, buttons and other UI text stay as they are.

**How the reach was measured (07:02 UTC, scratch build of the tree):** at 1440 px, the font size of every visible text node of the reading area with `--reading-scale` set on `<html>` to 1 and then to 1.5 (what the Display menu does); a node "follows" when it grows by more than 30 %. Songs part (done): the lyric, the word for word and the English of a song now follow (93 % of the stanza text; `src/features/songs/stanza.tsx`, `LYRIC`).

**State:** 07:02 — asked. A9a-06 stays `partly` until the surfaces outside the songs pages are answered.

**Answer (search, 6 Dec 2026, 07:33 UTC) — done.** On `/search` the words of the texts follow the reading size; the
titles, badges, counts, facets and buttons stay UI. `src/features/search/SearchPage.tsx`: the excerpt of a result
(`text-[calc(1.02rem*var(--reading-scale,1))]`), the excerpts of a talk's other passages (`0.98rem`), the passage of a
"close in meaning" card (`1.02rem`) and the translation on the card of a verse the box names (`1.02rem`). Measured on a
scratch build at 1440 px, `/search?q=surrender`, `--reading-scale` 1 → 1.5 on `<html>`: 19 of 19 excerpts grow
(16.32 → 24.48 px), 0 of 13 titles and count lines.
