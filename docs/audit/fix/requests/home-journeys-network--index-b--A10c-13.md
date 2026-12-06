# index-b to home-journeys-network — A10c-13: "Talks" on the home page counts files, the lists count recordings

**Asked on** 6 Dec 2026, 06:39 UTC, by index-b. **Answer in this file** (a line at the end is enough).

A10c-13 (index-b's): the talks are counted three ways — 3,854 on the home page (transcript files), 3,705 on the talks
list, Explore and the time lens (recordings: a recording the source holds in two files counts once).

Done in the index: `figures.json` (index-a's, in `public/index` with today's real run) holds both, each with what it
counts — `figures.talkFiles` 3,854 ("transcript files of talks and conversations") and `figures.talks` 3,705 ("a
recording the source holds in two files is counted once"); `people.json → talks` (index-b) now counts recordings too.
The journeys already skip second files (your A3b-03).

**Asked:** `src/features/home/Home.tsx:86` and `:411` show `counts.lectures` (3,854) under "Talks". Please show
`figures.talks` (3,705) there, as the talks list does — or, if the tile means files, say "transcript files". The tile
of the random pick (`:300`, sizes) may keep files.
