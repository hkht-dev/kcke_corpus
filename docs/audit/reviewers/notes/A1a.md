# A1a — Reading (preliminary notes, 01:30 UTC; being completed)

Saved early in case of a second stop. Findings are in `S/findings/A1a.jsonl`; the matrix and connection lines are marked PRELIMINARY until the last checks are done.

## Seen once, second reproduction pending (not yet in the findings file)
- Focus / recitation sheet (`role="dialog" aria-modal`) does not take keyboard focus and Tab walks through the hidden page behind it (`src/features/reader/VersePage.tsx:218`; `agents/A1a/out/t1.log`, line `mode.focus.tabStaysInside`).
- `/verse/BG` (bare book code): title "Bg. NaN.NaN" and an endless "Opening the verse…" (`VersePage.tsx:47-66`).
- `/verse/SB_2_01_000` (the invocation of Canto 2) is titled "SB 2.1.0" (`src/features/reader/lib.ts:61`).
- `/read/BG/SB_1_02` shows the Bhāgavatam chapter under a Bhagavad-gītā breadcrumb (`Chapter.tsx:28`); `/read/bg` and `/read/BG/bg_2` are not canonicalised.
- Verse hub: tab and year filter are not in the address and are lost on Back (`VerseHub.tsx:31-33`).
- Raw wiki-link markup survives the clean-up in about 1,227 places of 811 verse files and 291 places of 75 prose chapters (`agents/A1a/wiki.json`; e.g. `/verse/NOI_02`, `/books/LCFL/LCFL_CH04`) — on-screen check pending.

## Evidence
`S/agents/A1a/`: `matrix_main/` (22 addresses × 3 widths × 3 themes, screenshots + `matrix.json`), `out/t1.log` (layers, modes, arrows, redirects, unknown ids), `out/t2.log` (hub, related, anchors, bookmark, markers), `out/t3.log` (chapter), `cites_*.json`, `wiki.json`, `shots/`.
