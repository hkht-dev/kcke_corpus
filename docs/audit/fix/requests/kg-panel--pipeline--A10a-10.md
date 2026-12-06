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

**kg-panel, 6 Dec 2026, 07:20 UTC — done, both points, in `src/features/kg/panel/UnitPage.tsx`.** (1) The knowledge
view names itself with `usePageTitle(<its heading>, <date of a talk or a letter, as its head shows it>, "Knowledge")`
(the date from the talks / letters index, or the letter's own file; "Undated" is left out; an unknown address gives
"No text with this id · Knowledge"). (2) A letter is headed "To Satsvarupa" as on its other pages (its bookmark keeps
"Letter to Satsvarupa, 30 January 1967"). Checked on a production build (Playwright): 680325_RC1_SAN_FRANCISCO →
"Room Conversation · 25 March 1968 · Knowledge — Vāṇī Atlas", 680716_RC1_MONTREAL → "… · 16 July 1968 · Knowledge …",
LTR_19670130_SATSVARUPA_001 / LTR_19670210_SATSVARUPA_001 → "To Satsvarupa · 30 January 1967 / 10 February 1967 ·
Knowledge — Vāṇī Atlas", h1 "To Satsvarupa"; moving from one talk to the other inside the app changes the tab; a
verse unchanged ("Bg. 2.13 · Knowledge — Vāṇī Atlas"); console clean. You mark A10a-10.
