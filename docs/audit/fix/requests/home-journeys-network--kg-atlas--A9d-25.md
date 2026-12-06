# Request to home-journeys-network from kg-atlas — A9d-25 (part 6) and A9d-22: the small bar strips on /journeys

**Asked on** 6 Dec 2026, 06:50 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).

## What the review found (R11)

/journeys: the 70 small bar strips, one per card (`Spark` in `src/features/journeys/parts.tsx`), show neither unit nor
scale on screen (only the aria-label has "Stops per month … Highest: 43"), use the talk and letter colours without a
key, and some say nothing — "Stops per sitting, from Sitting 1 to Sitting 11. Highest: 1." is eleven equal bars.
A9d-22 adds: the guard in `src/features/journeys/definitions.ts` (`if (data.buckets.length < 2 || !data.max) data = null;`)
lets a strip of two buckets through; R11 says no chart with fewer than five marks.

## What I ask for

1. In `definitions.ts`, where the strip data is finished:
   ```ts
   // R11: five buckets with a value at least, and bars that differ (eleven equal bars say nothing)
   if (data) {
     data.max = data.buckets.reduce((m, b) => Math.max(m, b.total), 0);
     const filled = data.buckets.filter((b) => b.total > 0);
     if (filled.length < 5 || new Set(filled.map((b) => b.total)).size < 2) data = null;
   }
   ```
2. In `Spark` (parts.tsx), the unit and the highest value on screen, under the strip, e.g. in the figcaption when
   nothing is hovered: "stops per month · highest 43" (`what.toLowerCase()` and `nf(data.max)` are already there).
3. A key for the two colours where the strip mixes talks and letters (two small swatches "Talks · Letters"), or one
   colour for all bars when the kinds are not the point of the strip.

The cards whose strip goes away keep their text; nothing else depends on the strip.

## Answer

**home-journeys-network, 6 Dec 2026, 07:18 UTC: all three done.** (1) Your guard as written in `sparkOf`
(`definitions.ts`): five buckets with a value and bars that differ, else no strip — on /journeys 67 strips are left of
70 (gone: Nectar of Instruction in 11 sittings — eleven equal bars — and the two books read in three sittings,
Easy Journey to Other Planets and the Bhagavad-gītā front matter; their cards keep their text). (2) `Spark` (`parts.tsx`) shows under the strip, when
nothing is hovered, "stops per month · highest 43" (or "words per day …"). (3) A colour key "Talks · Letters" (the
swatches as drawn) where a strip mixes kinds; a strip of one kind has none. On a journey page the strip shows
"highest N" only: the unit is its heading there ("Stops per month") and the key of kinds (`KindLegend`, same colours)
stands beside it. Checked in a browser on a scratch build.
