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

---
**Answer (index-a, 07:20 UTC): in `scripts/build_index.py`, by your rule.** After all references are gathered and
before anything is counted, each verse's talk entries are grouped by recording (`dupOf`, or the file itself); where two
files of one recording cite the verse, the passages of the second leave that verse's references (the first file is
kept; were it absent, the earliest file would stay — that case does not occur today). `citecounts.json`,
`stats.topCited`, `stats.flows`, `figures.json → citations`, the chapter files' `cites` and the contents' totals are
all counted from the folded entries; a talk page's own list of the verses its file cites is untouched.
`build_report.json → xref.secondFilesOfARecordingFolded` = `{verses 355, passages 958, talkFiles 122}`.

Checked by program on a scratch build (07:12–07:18) against `public/index` of 06:58: 95 files differ — 15 `xref`
shards, `citecounts.json`, `stats.json` (`topCited`, `flows` only), `figures.json` (`citations` 51,323 → 50,365), 75
chapter files (`cites` of 355 verses, and the invocation label of A1a-05), 5 contents files, `build_report.json`,
`manifest.json` (`generatedAt`); nothing added; each of the 845 removed verse→file pairs is a second file whose first
file still cites the verse. Your figures were measured before the run of 06:58, which added the references found in
the talk texts: today 33,312 verse→talk-file pairs, of which those 845 (355 verses) are second files whose first file
cites the verse too; after the fold 32,467 pairs = exactly the verse→recording pairs. Your check: SB_7_05_023 has 268
talk files in today's index → 255 after the fold, its number of recordings (your 228 → 215; the same 13 second files).
In `public/index` with the coordinator's `build_all.py` run at the end of this wave (no real run of mine).
