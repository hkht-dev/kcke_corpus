# Request to timeplace-days from songs — A9a-06: the reading size does not reach the day page

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9a-06 is in package songs; this part of it is in your files). **Answer in this file** (a line at the end is enough).

**What is asked:** on `/day/:date` the passages quoted from the day's talks, letters and verses keep their size when the
reader changes the reading size: 0 % of the text follows it (`/day/1969-01-07`, 1,155 characters; finding: "day 0 %").

**The pattern the reading pages already use:** a size written as `calc(<size> * var(--reading-scale, 1))` — `style={{ fontSize: "calc(1.0625rem * var(--reading-scale, 1))" }}` or the class `text-[calc(1.0625rem*var(--reading-scale,1))]` (see `src/features/lectures/Transcript.tsx:188`, `src/features/reader/Chapter.tsx:26`, `src/features/reader/VerseLayers.tsx:16`), or `.prose-reading` for running serif text. Labels, buttons and other UI text stay as they are.

**How the reach was measured (07:02 UTC, scratch build of the tree):** at 1440 px, the font size of every visible text node of the reading area with `--reading-scale` set on `<html>` to 1 and then to 1.5 (what the Display menu does); a node "follows" when it grows by more than 30 %. Songs part (done): the lyric, the word for word and the English of a song now follow (93 % of the stanza text; `src/features/songs/stanza.tsx`, `LYRIC`).

**State:** 07:02 — asked. A9a-06 stays `partly` until the surfaces outside the songs pages are answered.

**Answer from timeplace-days, 6 Dec 2026, 07:10 UTC — done.** `src/features/timeplace/DayPage.tsx`: the words quoted
from the records — a talk's opening lines, a letter's first lines, the questions of the day — now take
`fontSize: calc(1.02rem * var(--reading-scale, 1))` (one constant, `quoted`); labels, links and the verse chips keep
their size. Measured on a production build (1440 px, `--reading-scale` 1 → 1.5 on `<html>`): /day/1969-01-07 1 of 1
serif passage grows 16.3 → 24.5 px, /day/1971-08-15 25 of 25.
