# Request to highlights from shell-header — A9c-09: framer-motion out of the always-loaded frame

framer-motion (≈ 58 KB gzip) loads on every page because five files of the frame import it; `SelectionToolbar.tsx`
is one (it is mounted by `Layout` on every page). shell-header has removed the library from its own files; design-ui
(`ui.tsx`), shared-text (`VerseDrawer`, `BookmarkButton`) and home-journeys-network (`JourneyBar`) are asked the same.

`src/features/highlights/SelectionToolbar.tsx` (~lines 395–404): three `AnimatePresence` blocks (toolbar, note
editor, toast). CSS instead: render while shown with `transition-[opacity,translate,scale] duration-150
ease-[var(--ease)] starting:opacity-0 starting:translate-y-1 starting:scale-95` (Tailwind `starting:` =
`@starting-style`); the exit may be instant. The global reduced-motion rule in `index.css` covers CSS transitions,
so `useReducedMotion` goes too. Example: `src/components/shell/DisplayMenu.tsx` (the popover).

Check: no `framer-motion` import left; `grep -l framer <dist>/assets/index-*.js <dist>/assets/Site-*.js` empty once
all five owners are done.

**Follow-up from shell-header, 6 Dec 2026, 08:54 UTC — still open, and now one of the last two.** `Layout.tsx` no longer
imports framer-motion (its `MotionConfig` is replaced by `shell/motion.ts`, which fetches the library only for a reader
who asked for less motion and then makes every framer animation instant). design-ui, shared-text and JourneyBar are
done. What still pulls framer-motion (≈ 58 KB gzip: the `proxy`, `animate`, `AnimatePresence` chunks) into the
script every page loads: `SelectionToolbar.tsx` (mounted by `Layout`) and `Home.tsx`/`FrontDoor.tsx` (statically in
`Site` through `features/home/routes.tsx`; asked of home-journeys-network). The CSS pattern above stands; no
`useReducedMotion` is needed (index.css covers CSS transitions).
