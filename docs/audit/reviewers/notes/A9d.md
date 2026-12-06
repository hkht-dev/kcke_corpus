# A9d — design rules R1–R12, site-wide (tracker row 11.3-rules) — WORKING VERSION, being completed

Reviewed commit 4274632bd, build served on http://127.0.0.1:4920. Evidence folder: `/tmp/claude-0/s/691897617006/scratchpad/audit/agents/A9d/`
(`out/desktop.jsonl`, `out/phone.jsonl`, `out/interact.jsonl`, `out/analysis_*.txt`, `static/*.json`, `shots/`).

## (a) What was checked
- Static search of `src/` (229 files): grids, colour tokens, headings, uppercase strings, cards, shadows, buttons, AI notices, charts, names, fonts.
- Browser, 1440x900 dark: 95 addresses (the 82 of `scripts/qa/smoke.mjs` + 13 detail pages) — computed styles. 0 console errors, 0 failed requests.
- Browser, 375x812 touch: the same 95 addresses — sideways scroll in dark, light and sepia (light and sepia by switching the theme class on the loaded page), controls under 44 px, text under 12 px, wrapping control rows.
- Interaction pass (47 addresses): selected looks after a click, knowledge panel closed/open, header menus. (running)

## (d) Figures so far
- Phone grids: 140 class strings with a breakpoint `grid-cols-…`; 0 without a base. Sideways scroll at 375 px: 0 of 95 addresses in three themes; 0 elements wider than the screen.
- R1: every listed wide page is 1400 px, every narrow one 1152 px, except song pages 1024 px; `/meaning` 1152 beside `/search` 1400.
- R3: 88 of 95 addresses have exactly one PageHeader h1. h2 sizes: 24 px x118, 18 px x98, 20 px x31, 30 px x19. 41 hand-made headings in source.
- R4: 2,771 uppercase text elements: `.label` 1,612, `.eyebrow` 786, hand-made 373 (13 looks). 56 hand-written class strings in 31 files.
- R5: 968 cards, 826 (85 %) with 16/20/24 px padding; 36 class strings outside p-4/5/6; 27 non-token shadow utilities.
- R6: primary buttons per address: 0 on 71, 1 on 23, 2 on 1 (`/`).
- R9: purport 74–75 characters a line (656 px, 18 px); `/meaning` passages 134; talk transcript 77–81; About lede 87–93.
- R10: 262 display numbers, 112 in `<Stat>` (all ink), 121 hand-made.
- R11: 11,303 of 28,068 concept pages would draw "Mentions over time" with fewer than 5 bars (5,961 with one bar).
- R12 at 375 px: 6,376 controls under 44 px on 95 addresses = shell 4,048 (footer links) + page controls 1,497 on 54 addresses + inline 540 + chart marks 291. Text under 12 px: 1,147 (tab-bar labels 11 px on every page).
- Fonts: no font service, no external stylesheet, 0 external hosts on 95 addresses; Bengali face fetched on 3 addresses only.

(The rule x section table, the 15 most frequent violations, the earlier-review check and the ideas follow in the final version.)
