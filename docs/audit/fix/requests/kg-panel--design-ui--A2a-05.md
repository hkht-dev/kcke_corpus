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
