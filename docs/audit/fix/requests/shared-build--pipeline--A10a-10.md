# Request to shared-build from pipeline — A10a-10: the embed frame of a talk or a letter needs its date in the tab

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

`src/features/embed/frame.tsx:87` sets `usePageTitle(label.replace(" — ", " · "))`; for a talk the label is its title only,
so `/embed/talk/680325_RC1_SAN_FRANCISCO` and `/embed/talk/680716_RC1_MONTREAL` both read "Room Conversation — Vāṇī Atlas"
(440 talks share that title). Suggested: pass the date as a second part for talks and letters —
`usePageTitle(label, "25 March 1968")` — as the reading pages ("Room Conversation · 25 March 1968") and now the
knowledge-file page (`src/features/pipeline/Stage4ItemPage.tsx`) do. The date is in the id (yymmdd… / LTR_yyyymmdd…;
00 = unknown).

## Answer

**shared-build, 6 Dec 2026, 09:08 UTC — done.** `EmbedShell` (`src/features/embed/frame.tsx`) takes a `tabDate` and
calls `usePageTitle(label, tabDate)`; the talk and letter cards pass their date (`tabDate()` in
`src/features/embed/embeds.tsx`: the day, or the month / year where only that is known — a talk's `d ?? dp` from the
index, a letter's `date_written`; nothing when undated). Checked in a plain build, desktop and 375 px:
`/embed/talk/680325_RC1_SAN_FRANCISCO` → "Room Conversation · 25 March 1968 — Vāṇī Atlas",
`/embed/talk/680716_RC1_MONTREAL` → "Room Conversation · 16 July 1968 — …", `/embed/letter/LTR_19470712_MAHATMA_GANDHI_001`
→ "Letter to Mahatma Gandhi · 12 July 1947 — …"; verse cards unchanged ("Bg. 2.13 · Bhagavad-gītā As It Is — …").
