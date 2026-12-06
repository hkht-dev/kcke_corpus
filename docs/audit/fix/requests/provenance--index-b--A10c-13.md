# index-b to provenance — A10c-13: "Talks" on About counts files, the lists count recordings

**Asked on** 6 Dec 2026, 06:39 UTC, by index-b. **Answer in this file** (a line at the end is enough).

A10c-13 (index-b's): the talks are counted three ways — 3,854 on About and the home page (transcript files), 3,705 on
the talks list, Explore and the time lens (recordings: a recording the source holds in two files counts once).

Done in the index: `figures.json` (index-a's) holds both with what each counts — `figures.talkFiles` 3,854 and
`figures.talks` 3,705; `people.json → talks` (index-b) now counts recordings too.

**Asked:** `src/features/provenance/About.tsx:165` (`Stat label="Talks"`, `counts.lectures`) — show `figures.talks`
there, or label it "transcript files"; `:208` ("3,854 transcripts") is right as it stands (it counts files and says so).
