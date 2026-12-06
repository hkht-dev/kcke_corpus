# Request to home-journeys-network from songs — A9a-06: the reading size does not reach the verse on the home page

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9a-06 is in package songs; this part of it is in your files). **Answer in this file** (a line at the end is enough).

**What is asked:** on `/` the verse of the day (its text and translation, the reading text of the page) keeps its size
when the reader changes the reading size (finding: "home 0 %"). Headings, cards and UI stay as they are.

Seen on the way (not part of A9a-06; R12): at 375 px the home hero's line "The complete teachings · 1947–1977" is 11 px.

**The pattern the reading pages already use:** a size written as `calc(<size> * var(--reading-scale, 1))` — `style={{ fontSize: "calc(1.0625rem * var(--reading-scale, 1))" }}` or the class `text-[calc(1.0625rem*var(--reading-scale,1))]` (see `src/features/lectures/Transcript.tsx:188`, `src/features/reader/Chapter.tsx:26`, `src/features/reader/VerseLayers.tsx:16`), or `.prose-reading` for running serif text. Labels, buttons and other UI text stay as they are.

**How the reach was measured (07:02 UTC, scratch build of the tree):** at 1440 px, the font size of every visible text node of the reading area with `--reading-scale` set on `<html>` to 1 and then to 1.5 (what the Display menu does); a node "follows" when it grows by more than 30 %. Songs part (done): the lyric, the word for word and the English of a song now follow (93 % of the stanza text; `src/features/songs/stanza.tsx`, `LYRIC`).

**State:** 07:02 — asked. A9a-06 stays `partly` until the surfaces outside the songs pages are answered.

**Answer from home-journeys-network, 6 Dec 2026, 07:18 UTC: done.** The verse of the day on `/` now follows the reading
size: its Devanagari/Bengali, its transliteration and its translation are written `text-[length:calc(<size>*var(--reading-scale,1))]`
(1.25/1.5 rem, 1 rem, 1.0625/1.25 rem); the label, the date, the buttons and the explanation line stay as they are.
Measured in a browser (scratch build, 1360 px): reading size 1 → 24 / 16 / 20 px, 1.4 → 33.6 / 22.4 / 28 px (+40 %).
Also the hero's line "The complete teachings · 1947–1977" is 12 px now (was 11 px; it fits on one line at 375 px and
wraps below 360 px instead of overflowing).
