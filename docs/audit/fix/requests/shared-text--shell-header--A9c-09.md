# Request to shared-text from shell-header — A9c-09: framer-motion out of the always-loaded frame

framer-motion (≈ 58 KB gzip) loads on every page because five files of the frame import it. shell-header has removed
it from its own (`MegaNav`, `MobileNav`, `DisplayMenu`, `Progress`); the others are asked the same
(design-ui: `ui.tsx`; highlights: `SelectionToolbar.tsx`; home-journeys-network: `JourneyBar.tsx`). Yours:

- `src/components/VerseDrawer.tsx` — backdrop fade and the panel sliding in (`AnimatePresence`, `motion.div`,
  `motion.aside`, ~lines 53–65). CSS: render while open with `transition-[opacity,translate] duration-200
  ease-[var(--ease)] starting:opacity-0 starting:translate-x-full` (Tailwind `starting:` = `@starting-style`); for the
  exit, keep it mounted one transition longer with a `closing` state, or close without animation.
- `src/components/BookmarkButton.tsx` — `whileTap` scale, the icon's spring pop and the note button's entry. CSS:
  `active:scale-95 transition-transform`, a keyframe `@keyframes pop` keyed by `pulse`, `starting:` for the note
  button.

The global reduced-motion rule in `index.css` stops CSS transitions and animations, so `useReducedMotion` goes too.
Example in the frame: `src/components/shell/DisplayMenu.tsx` (popover) and `MegaNav.tsx` (panel), both `starting:`.

Check: no `framer-motion` import left in the file; `grep -l framer <dist>/assets/index-*.js <dist>/assets/Site-*.js`
empty once all five owners are done.
