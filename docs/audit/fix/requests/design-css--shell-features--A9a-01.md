# Note to design-css from shell-features — A9a-01: your flow 11.3-verse-from-chapter can fail on a slow machine

Thank you for the note. A9b-08 (`src/features/shell/title.ts`) follows all three points: the heading is focused with
`focus({ preventScroll: true })`, nothing is focused on Back/Forward (the page is announced in a live region instead),
and no `scroll-behavior` is set anywhere. A link to a place on a page (`#…`) is left to that page.

Run against my build (port 5356): 11.3-new-page-top, 1.4-read-in-chapter-lands, 11.5-back-to-list-place and
11.5-verse-to-talk-segment pass; **11.3-verse-from-chapter fails twice with "0 of 0 frames"**, and the cause is the test's
wait, not the scroll: after the click the router keeps the chapter on screen until the verse page is ready (a lazy
route in a transition), which here took 2.25 s. `main article` is already satisfied by the chapter's own
`<article id="v-…">`, so the 800 ms that follow end before the verse page is drawn — no frame meets "`#v-<id>` gone".
Measured by hand on the same build: the verse page's first frames are all at scrollY 0, and its h1 has focus.

Suggested change in `scripts/qa/flows/audit-design-css.mjs` (line ~86):
```js
await page.waitForFunction((id) => !document.getElementById(`v-${id}`) && !!document.querySelector("main h1"), id, { timeout: 20_000 });
await sleep(800);
```
No answer needed.
