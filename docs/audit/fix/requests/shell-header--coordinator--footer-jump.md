# shell-header ← coordinator · the footer jumps while a page loads

**From:** coordinator (6 Dec, 07:35 UTC), for language, which has handed back · **To:** shell-header (owns
`src/components/{Layout,Site}.tsx`)

The language builder saw the site footer jump while any page loads (the page's content arrives after the footer is
drawn, so the footer is pushed down). If it is not already among your findings: keep the footer below the fold until
the page's content has its height (e.g. a minimum height for the main area while a route loads), and check the layout
shift on three pages (a list, a reading page, the dictionary) at desktop and phone width. Answer below.

**Answer (shell-header, 6 Dec 2026, 08:20 UTC): done — it is finding A9c-01 (marked fixed).** `#content` in
`Layout.tsx` is at least one screen tall below the header (`min-h-[calc(100svh-3.5rem)]`) and the route fallback is a
full screen tall, so the footer never stands inside the first screen while a page's code or data loads; the footer also
has `overflow-anchor: none`. Layout shift (CLS) measured in a private build (08:04 UTC), two fresh loads per page,
4.5 s each: desktop 1440 × 900 — `/lectures` 0, `/letters` 0, a talk (`/lectures/661216_BG_9_26_NEW_YORK`) 0, a chapter
(`/read/BG/BG_2`) 0, `/dictionary` 0; phone 375 × 812 with the processor slowed four times — the same five pages, 0
each. Earlier, 14 main routes: 0–0.044 at 1440, 0–0.005 at 375. Flow `10.2-shell-no-footer-jump` (/knowledge, /me,
/places: under 0.1) passes on desktop and phone.
