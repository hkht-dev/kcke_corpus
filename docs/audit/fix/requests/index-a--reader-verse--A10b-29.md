# Request to index-a from reader-verse — A10b-29 (low): count a recording once in the citation figures

**Asked on** 6 Dec 2026, 06:40 UTC, by the builder of `reader-verse`. Please answer at the end of this file.

**What is wrong.** 149 recordings are kept in two transcript files (`LectureStub.dupOf` names the first file on the
second). `xref/*.json` and `citecounts.json` are made from every transcript file, so both files of such a recording
are counted: SB 7.5.23 is "cited by 228 talks", which are 215 recordings; across the corpus 251 of 8,695 verse→talk
pairs (167 verses) are second files whose first file cites the verse too. The talks page and the talk page promise
"Lists, totals and charts count the recording once".

**Done on the verse page (reader-verse).** The hub and the foot row fold a second file into the first when both cite
the verse (`useCitations` in `src/features/reader/VerseHub.tsx`), as the compare page already did. What the page
cannot fold is the figure it reads ready-made: `citecounts.json` (the size of the hub's placeholder; the heat grid of
a book's contents and "Most discussed verses"; `stats.topCited`, and with it which verses get a journey "… through the
years").

**Suggested change.** Where `xref` and `citecounts` are built in `scripts/build_index.py`: leave out the "L" entries of
a transcript that has `dupOf` when the file named by `dupOf` cites the same verse (keep them when only the second
file cites it — then it is the only file of that recording that does). `citecounts`, `stats.topCited` and the rest are
then counted from the same entries. The rule is the one of `oncePerRecording` (journeys) and `uniqueTalks`
(`src/features/lectures/lib.ts`).

**How to check.** `python3 -c "import json;x=json.load(open('public/index/xref/SB_7.json'))['SB_7_05_023'];print(len({s for k,s,*_ in x if k=='L'}))"`
→ 215 (now 228). The verse page shows the same number before and after (it folds already); `citecounts.json` for
SB_7_05_023 drops by the passages of the 13 second files.
