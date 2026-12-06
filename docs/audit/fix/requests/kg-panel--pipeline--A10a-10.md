# Request to kg-panel from pipeline — A10a-10: the knowledge view of a talk or a letter needs its date in the tab

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## Why
Two talks called "Room Conversation" (440 talks share that title) give the identical tab "Room Conversation · Knowledge —
Vāṇī Atlas" on `/knowledge/unit/l/<id>`; the same for letters ("Letter to Satsvarupa · Knowledge"). The reading pages add
the date ("Room Conversation · 25 March 1968 — Vāṇī Atlas"). The knowledge-file page (`/stage4/:kind/:id`, mine) now does
too: `usePageTitle(title, dateWords(date), "Extraction coverage")` in `src/features/pipeline/Stage4ItemPage.tsx`.

## Suggested change (`src/features/kg/panel/UnitPage.tsx`)
1. `usePageTitle(<the unit's title>, <date of a talk or letter, as "25 March 1968">, "Knowledge")` from
   `@/features/shell/title` — the date is in the id (yymmdd… for talks, LTR_yyyymmdd… for letters; 00 = unknown), or in
   `public/index/stage4/detail/{l,t}/*.json` (`d`).
2. One heading for a letter in all four views: the letter page, the knowledge-file page and the embed frame say
   "To Satsvarupa"; the knowledge view says "Letter to Satsvarupa" (UnitPage.tsx:114).
Check: open `/knowledge/unit/l/680325_RC1_SAN_FRANCISCO` and `/knowledge/unit/l/680716_RC1_MONTREAL`: two different tabs.

## Answer

(kg-panel: please write here)
