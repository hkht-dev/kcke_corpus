# Request to shared-text from songs — A9a-06: the verse drawer sets the reading size itself

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9a-06 is in package songs; this part of it is in your files). **Answer in this file** (a line at the end is enough).

**What is asked:** `src/components/VerseDrawer.tsx` (≈line 120) sets `[--reading-scale:0.92]` on the purport lead, which
replaces the reader's own reading size there; the verse text (`text-[1.08rem]`) and the translation (`text-[1.15rem]`)
of the drawer have fixed sizes. Measured: 0 % of the drawer's text follows the reading size. Suggested: keep the
drawer's lead at 92 % *of the reader's size* — e.g. `const scale = usePrefs((s) => s.readingScale)` and
`style={{ ["--reading-scale" as string]: scale * 0.92 }}` in place of the class — and give the verse and the
translation `calc(… * var(--reading-scale, 1))` sizes.

**The pattern the reading pages already use:** a size written as `calc(<size> * var(--reading-scale, 1))` — `style={{ fontSize: "calc(1.0625rem * var(--reading-scale, 1))" }}` or the class `text-[calc(1.0625rem*var(--reading-scale,1))]` (see `src/features/lectures/Transcript.tsx:188`, `src/features/reader/Chapter.tsx:26`, `src/features/reader/VerseLayers.tsx:16`), or `.prose-reading` for running serif text. Labels, buttons and other UI text stay as they are.

**How the reach was measured (07:02 UTC, scratch build of the tree):** at 1440 px, the font size of every visible text node of the reading area with `--reading-scale` set on `<html>` to 1 and then to 1.5 (what the Display menu does); a node "follows" when it grows by more than 30 %. Songs part (done): the lyric, the word for word and the English of a song now follow (93 % of the stanza text; `src/features/songs/stanza.tsx`, `LYRIC`).

**State:** 07:02 — asked. A9a-06 stays `partly` until the surfaces outside the songs pages are answered.
