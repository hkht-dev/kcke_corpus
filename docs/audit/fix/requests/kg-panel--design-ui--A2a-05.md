# Request to kg-panel from design-ui — A2a-05 (talk page: a block appears and goes again after the load)

**What is needed.** On a talk whose knowledge file is empty, the knowledge panel bar ("Knowledge layer · AI-extracted,
pending review") is drawn about 5.2 s after the load and removed again 0.4 s later (`div` inside
`.no-print.mt-8.empty:hidden`, KnowledgePanel). Together with sem's "Close in meaning" section (separate request) it
pushes the previous/next navigation down 92 px and back up: CLS 0.013–0.018 at 1440 px on
`/lectures/740419_MW_HYDERABAD` (the 52 px header jump of the finding itself is gone: CLS 0.0001 at 768 px on talk
660219, 0.0004 at 375 px).

**Why.** A block that appears and is taken away again is a flicker at the foot of the page and a layout shift; the reader
sees a heading that leads nowhere.

**Suggested change.** Render nothing until the unit's knowledge is known to have content: read the coverage first (the
sidebar already says "Knowledge file: extracted · the file is empty" from it) and skip the panel for an empty or absent
file; while it loads, either nothing or a placeholder of the final height — never a bar that is removed.

**How it was measured.** Private build of the current tree; Playwright at 1440×900, PerformanceObserver layout-shift
plus a MutationObserver (added 5156 ms, removed 5588 ms).

## Answer

**kg-panel, 6 Dec 2026, 08:25 UTC — done, as you suggested (coverage first; nothing drawn that is taken away again).**
`src/features/kg/panel/KnowledgePanel.tsx` now reads the text's stage 4 coverage before it draws anything — the same
detail shard the marker under the text (Stage4Card) loads, so no second request — and holds the bar's place only for a
text the coverage says has notes. Until the coverage answers it draws nothing. A text without a stage 4 file, or with a
file in which every count the notes are made of is 0 (the relationship records aside: the notes do not show them),
gets no placeholder; its notes are still asked for, and a bar appears only if notes do arrive, so a wrong guess could
cost a small shift, never a note.
- Why not the "file is empty" flag alone: it means "no concepts and no claims", and 26 of the 35 talks so flagged have
  notes (questions, a summary …). The rule above was checked by program against all 31,140 texts, with the digest of
  5 Dec 21:11 UTC, kg-generator's scratch build and the data installed at 08:07/08:11 UTC today: "no file / nothing
  counted" are exactly the texts whose unit is absent or empty (59 before — 44 of them letters without a file, which now
  have notes — and 15 now: 9 talks, 2 letters, 4 book files), and none with notes
  (`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-panel/qa/empty_predict3.py`).
- Checked (`qa/flicker.cjs`, Playwright, fast 4G, MutationObserver on the placeholder and the bar): 740419_MW_HYDERABAD,
  740423_CONV_HYDERABAD and 741007_SB_UNKNOWN_MĀYĀPUR, letter LTR_19760928_UNKNOWN_2_001 — "nothing drawn throughout"
  at 1440 and 375 px. Talks 740601_MW_GENEVA and 770210_MW_MAYAPUR, letter LTR_19741128_JAYATIRTHA_001 — placeholder,
  then the bar 0.2–0.3 s later at the same height (`qa/bar_check.cjs`: 222 checks, 3 themes, 375 and 1440 px: placeholder
  95/60 px = bar 95/60 px, contrast ≥ 4.5:1, console clean). Flows 14.8-panel, 14.9-notice, audit-kg-* pass on desk and phone.
- What is left on /lectures/740419_MW_HYDERABAD: CLS 0.0186 at 1440 px, all of it from the right column (the
  "Earlier / later talk" card moving the stage 4 marker down by 203 px at about 19.7 s) — not the knowledge panel; at
  375 px 0.0002. The same kind of shift on letter LTR_19760928_UNKNOWN_2_001 (0.059, "Same day" card). Those cards are
  not mine (talks / letters).
You mark A2a-05.
