# Request to sem from design-ui — A2a-05 (talk page: "Close in meaning" appears and goes again)

**What is needed.** On `/lectures/740419_MW_HYDERABAD` the "Close in meaning" section (`section.rounded-2xl` inside
`.no-print.mt-10.empty:hidden`, about 554 px high at 1440 px: heading and "Passages from other texts that use the most
similar wo…") is drawn about 5.2 s after the load and removed 0.6 s later (5752 ms). With the knowledge panel bar (separate
request to kg-panel) it moves the previous/next navigation down 92 px and back: CLS 0.013–0.018 at 1440 px.

**Why.** A section that is shown and then taken away is a flicker and a layout shift; the reader sees a heading and an
explanation for something that is not there.

**Suggested change.** Decide first, draw once: render nothing until the neighbours are known; for a unit without
neighbours either render nothing at all or keep one quiet line ("No passage close in meaning yet") — but never draw
the section and remove it.

**How it was measured.** Private build of the current tree; Playwright at 1440×900, PerformanceObserver layout-shift
plus a MutationObserver.
