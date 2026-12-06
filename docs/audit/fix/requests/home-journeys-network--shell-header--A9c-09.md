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
