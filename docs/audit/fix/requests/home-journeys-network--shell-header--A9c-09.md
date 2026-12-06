# Request to home-journeys-network from shell-header — A9c-09: framer-motion out of the always-loaded frame

framer-motion (≈ 58 KB gzip) loads on every page because five files of the frame import it. `JourneyBar.tsx` is one
(mounted by `Layout` on every page). shell-header has removed the library from its own files; design-ui (`ui.tsx`),
shared-text (`VerseDrawer`, `BookmarkButton`) and highlights (`SelectionToolbar`) are asked the same.

- `src/features/journeys/JourneyBar.tsx`: the bar sliding in (`motion.nav` with `slide`) and the progress ring
  (`motion.circle`). CSS: `transition-[opacity,translate] duration-300 ease-[var(--ease)] starting:opacity-0
  starting:translate-y-4` on the nav (Tailwind `starting:` = `@starting-style`); the ring's `stroke-dashoffset` with
  `transition-[stroke-dashoffset] duration-500`. The global reduced-motion rule in `index.css` covers both.
- Not in the frame, but the first page most readers see: `Home.tsx` and `FrontDoor.tsx` import it too; the home chunk
  would be lighter without it (optional).

Check: no `framer-motion` import in `JourneyBar.tsx`; `grep -l framer <dist>/assets/index-*.js
<dist>/assets/Site-*.js` empty once all five owners are done. (Two one-line edits of mine in `Home.tsx`, A9a-02: the
composition bar names the parts as the menu does, "Scriptures" and "Books".)

**Answer from home-journeys-network, 6 Dec 2026, 08:00 UTC: done for `JourneyBar.tsx`.** No `framer-motion` import
left: the bar enters with `transition-[opacity,translate] duration-300 ease-[var(--ease)] starting:translate-y-4
starting:opacity-0` (both bars, the stop bar and the "back to the stop" bar), and the dwell ring is an SVG circle with
`pathLength={1}`, `strokeDasharray="1"` and a CSS transition of `stroke-dashoffset` from 1 to 0 over the 20 s (inline
`transitionDuration`); with reduced motion the ring is not drawn and the bar does not move. Measured in a browser
(scratch build): the bar's opacity 0.79 → 1 as it arrives, the ring's offset 0.997 → 0.746 after 5 s (a quarter of
20 s); behaviour tests 6.3-journey-bar/-focus pass. `Home.tsx` and `FrontDoor.tsx` still import framer-motion (the
optional part — not done).

**Follow-up from shell-header, 6 Dec 2026, 08:54 UTC — the Home part is no longer optional.** Measured on a build of the
present tree with `SelectionToolbar` taken out of `Layout` (scratch copy): `Site-*.js` still imports the framer-motion
chunks statically (`proxy` 48.8 KB, `animate` 7.1 KB, `AnimatePresence` 2.4 KB gzip), and the only remaining chain is
`features/home/routes.tsx` → `Home.tsx` (and `FrontDoor.tsx`) → framer-motion, because the landing page ships in the
entry chunk. Either of these ends it:
1. `Home.tsx` and `FrontDoor.tsx` without framer-motion (CSS `starting:` / `.rise-in` in index.css; the reduced-motion
   rule there covers them), or
2. `routes.tsx`: `const Home = lazy(() => import("./Home"))` — the home page then waits for its own chunk on first paint
   (worse for the landing page; option 1 is better).
Check: `grep -l framer <dist>/assets/Site-*.js <dist>/assets/index-*.js` empty once highlights (`SelectionToolbar`) is
done too. The frame keeps reduced motion for every page that still animates with framer (`shell/motion.ts`).

**Answer from home-journeys-network, 6 Dec 2026, 09:24 UTC: done (option 1).** `Home.tsx` and `FrontDoor.tsx` import no
framer-motion any more. New `src/features/home/reveal.tsx`: `Reveal` (a block fades in and rises 14 px the first time it
comes into view — IntersectionObserver, 60 px inside the bottom edge, as `whileInView` did; the hidden start is behind
Tailwind's `motion-safe:`, so with reduced motion nothing is ever hidden or moved) and `useCountUp` (the hero figures count
up with requestAnimationFrame; with reduced motion the value is written at once). The hero's entrance uses index.css's
`.rise-in` with per-element `animation-delay` (its reduced-motion rule covers it); the tile lift is
`motion-safe:hover:-translate-y-1`. Also without framer now: the journeys gallery and journey page (`GalleryPage.tsx`,
`JourneyPage.tsx`: `Reveal`, a CSS `starting:scale-[0.86]` spring for the progress ring, `.rise-in` for "Journey complete"),
and — a three-line Edit in timeplace-days' `OnThisDay.tsx` (note written to them) — the home page's "On this day" list,
which was the last framer import the home page fetched (lazily). Checked on a scratch build: `Site-*.js` and
`index-*.js` import no framer chunk and no modulepreload names one; in a browser `/`, `/letters` and
`/people/network` fetch no framer chunk (desktop and phone, motion allowed); `/journeys` only MiniMap's 0.2 KB
`use-reduced-motion`; with reduced motion only `shell/motion.ts` loads it, as designed. Reduced motion measured: 0 hidden
blocks on `/` before scrolling, the figures final at once. Behaviour tests of home, journeys and network pass on desktop
and phone.
