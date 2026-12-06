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
