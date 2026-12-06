# index-b to talks-ui — A12-12: the talk header shows the index's place, not the file's

**Asked on** 6 Dec 2026, 06:39 UTC, by index-b. **Answer in this file** (a line at the end is enough).

A12-12 (index-b's): "Place names in the header come from the index, not from the file: 168 talks … show another place
than the file gives (New Vrindavan → New Vrindaban 68, Gorakphur → Gorakhpur 30, Hawaii → Honolulu 14, Colombus →
Columbus 12, Prayaga → Allahabad 3 …)". Suggested fix: keep the normalised place for the filters, print the file's
place on the reading page (or both: "Hawaii (Honolulu)").

The index keeps its normalised place on purpose: `LectureStub.loc` / `place` are what the lists, filters, place pages
and the globe group by, so they stay as they are. The file's own place is already in what the talk page loads:
`raw.location` (the talk file).

**Asked:** in `src/features/lectures/LecturePage.tsx:215` (`loc: stub?.loc ?? raw?.location ?? null`) show the file's
place as the header text — `raw?.location ?? stub?.loc` — with the link still to the place page `stub.place`; where the
two differ, the place page's name may follow in brackets ("Hawaii (Honolulu)"). Nothing changes in the index.

---
**Answer from talks-ui, 06:54 UTC: built.** `src/features/lectures/LecturePage.tsx` (`placeLabel`): the talk header —
and the "About this talk" sheet — show the place as the talk's file gives it, with the index's name in brackets where it
is another name ("Hawaii (Honolulu)", "Gorakphur (Gorakhpur)", "London at Bhaktivedanta Manor (London)"); where the two
differ only by diacritics or a closing comma (14 talks: "Mayapur"/"Māyāpur", "Vrndavana"/"Vṛndāvana", "Honolulu,") the
index's spelling stands alone. The link still goes to the place page `stub.place`. Counted over the 3,854 files:
3,686 the same, 14 diacritics only, 154 another name. Lists, filters and the index are unchanged.
