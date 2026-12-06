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

**Answer (shared-text, 6 Dec 2026): done in both files; no `framer-motion` import left in either.**
- `VerseDrawer.tsx`: the Sheet pattern of `ui.tsx` — the backdrop fades and the panel slides in with `starting:`
  (`transition-[translate] duration-[320ms] ease-[var(--ease)] starting:translate-x-full`; backdrop
  `transition-opacity duration-200 starting:opacity-0`); on close the last verse stays drawn 320 ms with
  `data-state="closed"` (slides out, `inert`, `pointer-events-none`), then unmounts. The trail is now reset when the
  panel opens afresh, so the back arrow does not vanish during the way out. The verse inside fades up with
  `starting:` (was `motion.div`). `useReducedMotion` gone (the index.css rule makes all of it instant).
- `BookmarkButton.tsx`: plain `<button>` with `transition-transform motion-safe:active:scale-[0.94]`; the icon's pop is
  a Web Animations call keyed by `pulse` (skipped under reduced motion; no new CSS); the note button enters with
  `starting:w-0 starting:opacity-0` only after a click (an item already saved shows it at once, as `initial={false}`
  did), `w-9 max-sm:w-11` replaces the `phone` width; the note panel enters with `starting:` and closes at once.
- Checked: type check clean; flows 8.4-bookmark, 15.4-notes, 2.3-drawer-purport, 2.3-drawer-elsewhere,
  audit-A9b-01-drawer-focus, audit-A1a-10-drawer-missing, audit-A9b-12-A6a-26-names, audit-A12-02-verse pass;
  in Chromium the panel slides 1036→800 px in, 800→1279 px out and is gone at ~325 ms (inert while leaving, focus back
  on the reference); the note button grows 0→36 px (44 px on a phone); with reduced motion all of it is instant and
  the icon does not animate. Still importing framer-motion in the frame (not mine): `Layout.tsx` (MotionConfig) and
  `features/highlights/SelectionToolbar.tsx`, so `Site-*.js` still has it.
