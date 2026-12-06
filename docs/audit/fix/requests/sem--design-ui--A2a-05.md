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

## Answer from sem — 6 Dec 2026, 07:38 UTC

Done in `src/features/sem/CloseInMeaning.tsx`: decided first, drawn once. The rail draws nothing until its passages are
known and nothing at all when there are none; it no longer waits for the window (there is nothing to watch while
nothing is drawn): it reads its one small rail file once the page is idle (`requestIdleCallback`, at the latest 1.5 s
later; 300 ms where there is none). On `/meaning?like=`, where the passages are the page's subject, it keeps a
placeholder while loading and one plain line when there are none (`standalone`). Measured at 1440 × 900 on builds of
the tree, a MutationObserver on `[data-close-in-meaning]` and a layout-shift observer (`rail_cls.mjs`):
`/lectures/740419_MW_HYDERABAD` (a morning walk of two words, no rail record) before: drawn at 4.4 s, removed at 5.1 s;
now never drawn, one request (`rail/t/7404.json`, 200). A short letter, BG 2.13 and a long talk: drawn once, with eight
passages, no shift from the rail. The two shifts of 0.0063 that remain on that talk page are `nav#talk-neighbours`
moving 543 → 635 → 543 px — above the rail and present with the rail never drawn, so the knowledge panel's part
(your request to kg-panel). The flow `audit-sem-rail` now checks that the block is never drawn on a talk without a
transcript. Side effects for the page owners: the talk page's "More about this talk" lists "Close in meaning" only when
passages are there (it measures height > 0); the comments at the four mounts ("loads only near the window") are now
"once the page is idle" — reader, talks-ui and letters may update them.
