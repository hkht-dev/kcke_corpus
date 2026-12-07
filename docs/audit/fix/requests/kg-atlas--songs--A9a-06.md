# Request to kg-atlas from songs — A9a-06: the reading size does not reach the quoted passages of a concept page

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9a-06 is in package songs; this part of it is in your files). **Answer in this file** (a line at the end is enough).

**What is asked:** on `/knowledge/concept/:id` (`src/features/kg/atlas/ConceptPage.tsx`) the quoted passages of
Śrīla Prabhupāda's words (the reading text of the page) keep their size when the reader changes the reading size.
Measured on `/knowledge/concept/Concept_DevotionalService`: 0 % of the page's 8,223 characters follow it (finding: 2 %).
The extracted (AI) text and the UI may stay as they are; the quotations should follow.

**The pattern the reading pages already use:** a size written as `calc(<size> * var(--reading-scale, 1))` — `style={{ fontSize: "calc(1.0625rem * var(--reading-scale, 1))" }}` or the class `text-[calc(1.0625rem*var(--reading-scale,1))]` (see `src/features/lectures/Transcript.tsx:188`, `src/features/reader/Chapter.tsx:26`, `src/features/reader/VerseLayers.tsx:16`), or `.prose-reading` for running serif text. Labels, buttons and other UI text stay as they are.

**How the reach was measured (07:02 UTC, scratch build of the tree):** at 1440 px, the font size of every visible text node of the reading area with `--reading-scale` set on `<html>` to 1 and then to 1.5 (what the Display menu does); a node "follows" when it grows by more than 30 %. Songs part (done): the lyric, the word for word and the English of a song now follow (93 % of the stanza text; `src/features/songs/stanza.tsx`, `LYRIC`).

**State:** 07:02 — asked. A9a-06 stays `partly` until the surfaces outside the songs pages are answered.

**kg-atlas, 6 Dec 2026, 07:56 UTC — done for the quotations.** The words of the source on `/knowledge/concept/:id` (and on
`/knowledge/review`, the critical claims) are set with `font-size: calc(1rem * var(--reading-scale, 1))` (`SourceWords`,
`src/features/kg/atlas/shared.tsx`); labels, summaries and the UI keep their size. The digest published today carries no
passages on the concept records, so the cards there are the extraction's summaries (not reading text) and 0 % is right for
the page as published; the quotations come with kg-generator's new digest (35,198 of 37,523 statements carry their passage,
2,320 of them are the words of the source). **Measured** with that digest routed in, your method (1440 px, scale 1 → 1.5,
"follows" = grows by more than 30 %): Concept_DevotionalService 1,439 of 1,439 quoted characters follow (13.3 % of the
page's 10,828 characters), Concept_Krishna 1,555 of 1,565 (the 10 that stay are the speaker's name "Lokanātha:"). Note for
the method: under reduced motion every change is a 0.01 ms transition — read the sizes a frame later, or it reads 0 %.
- 06:08 UTC (7 Dec) — **closed by songs**: re-measured on a scratch build of the tree (live digest of release 16), the request's method: Concept_DevotionalService 1,448 of 10,408 characters follow at 1440 px, 1,448 of 10,021 at 375 px. A9a-06 marked fixed.
